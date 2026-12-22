"""A chat model behind any OpenAI-compatible chat completions endpoint (Groq by default)."""

from __future__ import annotations

import logging
import time
from collections.abc import Callable
from http import HTTPStatus
from typing import Annotated, Any, Protocol

import httpx
from fastapi import Depends

from app.config.settings import Settings, get_settings
from app.shared.errors import DomainError

logger = logging.getLogger("claimdesk.agents")

# Busy (503) and rate-limited (429) calls are worth a retry after a short wait.
RETRYABLE_STATUSES = {HTTPStatus.TOO_MANY_REQUESTS, HTTPStatus.SERVICE_UNAVAILABLE}
MAX_ATTEMPTS = 3
# Someone is waiting at the form and their browser can read the photo instead: fail fast.
VISION_ATTEMPTS = 1
RETRY_WAIT_SECONDS = 2
# Longest wait honoured from a provider's retry-after header, so a turn never hangs.
MAX_RETRY_WAIT_SECONDS = 30
REASON_LOG_CHARS = 300

Message = dict[str, Any]
ToolSchema = dict[str, Any]


class AgentUnavailableError(DomainError):
    """No model is configured, so the agents are off."""

    status_code = 503


class ModelCallError(DomainError):
    """The model could not be reached or returned something unusable."""

    status_code = 502


class ChatModel(Protocol):
    """One model call: the conversation so far in, the assistant's next message out."""

    def complete(self, messages: list[Message], tools: list[ToolSchema]) -> Message: ...


class VisionModel(Protocol):
    """One question about some images in, a JSON object as text out."""

    def answer_in_json(self, instructions: str, image_urls: list[str]) -> str: ...


class OpenAICompatibleModel:
    """Calls ``POST {base_url}/chat/completions`` with tool definitions.

    The assistant message is returned exactly as received, so provider-specific fields
    (such as a reasoning model's reasoning) go back unchanged in the next request.
    """

    def __init__(
        self,
        settings: Settings,
        transport: httpx.BaseTransport | None = None,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        if not settings.llm_api_key:
            raise AgentUnavailableError("The AI assistant isn't set up on this server.")
        self._api_key = settings.llm_api_key
        self._url = f"{settings.llm_base_url.rstrip('/')}/chat/completions"
        self._model = settings.llm_model
        self._vision_model = settings.llm_vision_model
        self._timeout_seconds = settings.llm_timeout_seconds
        self._reasoning_effort = settings.llm_reasoning_effort
        self._transport = transport
        self._sleep = sleep

    def complete(self, messages: list[Message], tools: list[ToolSchema]) -> Message:
        """Ask the model for its next message.

        A busy or rate-limited model is retried a couple of times with a short wait.

        Raises:
            ModelCallError: network failure, an error status, or a reply with no message.
        """
        body: dict[str, Any] = {"model": self._model, "messages": messages}
        if tools:
            body.update(tools=tools, tool_choice="auto")
        if self._reasoning_effort:
            body["reasoning_effort"] = self._reasoning_effort
        return self._send(body, MAX_ATTEMPTS)

    def answer_in_json(self, instructions: str, image_urls: list[str]) -> str:
        """Ask the vision model about images, given as URLs or data URLs.

        JSON mode only promises valid JSON, not a shape, so callers must validate the reply.

        Raises:
            AgentUnavailableError: no vision model is configured.
            ModelCallError: network failure, an error status, or a reply with no text.
        """
        if not self._vision_model:
            raise AgentUnavailableError("Reading photos isn't set up on this server.")
        images = [{"type": "image_url", "image_url": {"url": url}} for url in image_urls]
        body = {
            "model": self._vision_model,
            "messages": [
                {"role": "user", "content": [{"type": "text", "text": instructions}, *images]}
            ],
            "response_format": {"type": "json_object"},
            # Copying figures needs the most likely reading, not a varied one.
            "temperature": 0,
        }
        content = self._send(body, VISION_ATTEMPTS).get("content")
        if not isinstance(content, str) or not content.strip():
            raise ModelCallError("The AI model sent an empty reply. Try again.")
        return content

    def _send(self, body: dict[str, Any], max_attempts: int) -> Message:
        for attempt in range(1, max_attempts + 1):
            response = self._post(body)
            if response.is_success:
                return _first_message(response.json())
            status = response.status_code
            # The provider's own reason; error bodies never echo the key.
            logger.warning(
                "Model call failed with HTTP %s (attempt %s of %s): %s",
                status,
                attempt,
                max_attempts,
                _provider_reason(response),
            )
            if not _is_retryable(response) or attempt == max_attempts:
                raise ModelCallError(_message_for_status(status))
            self._sleep(_retry_wait_seconds(response, attempt))
        raise AssertionError("unreachable: the loop always returns or raises")

    def _post(self, body: dict[str, Any]) -> httpx.Response:
        try:
            with httpx.Client(timeout=self._timeout_seconds, transport=self._transport) as client:
                return client.post(
                    self._url,
                    json=body,
                    headers={"Authorization": f"Bearer {self._api_key}"},
                )
        except httpx.RequestError as error:
            logger.warning("Model call failed: %s", type(error).__name__)
            raise ModelCallError("Couldn't reach the AI model. Try again.") from error


def _is_retryable(response: httpx.Response) -> bool:
    """Busy, rate-limited, or a malformed tool call the provider refused to pass on.

    Groq answers 400 with ``failed_generation`` when the model's tool call breaks the
    schema; its docs recommend trying the same request again.
    """
    if response.status_code in RETRYABLE_STATUSES:
        return True
    if response.status_code != HTTPStatus.BAD_REQUEST:
        return False
    try:
        error = response.json().get("error")
    except (ValueError, AttributeError):
        return False
    return isinstance(error, dict) and (
        error.get("code") == "tool_use_failed" or "failed_generation" in error
    )


def _retry_wait_seconds(response: httpx.Response, attempt: int) -> float:
    """How long to wait before retrying: the provider's retry-after, else a backoff."""
    try:
        asked = float(response.headers.get("retry-after", ""))
    except ValueError:
        return RETRY_WAIT_SECONDS * attempt
    return min(max(asked, 0), MAX_RETRY_WAIT_SECONDS)


def _provider_reason(response: httpx.Response) -> str:
    """The error message the provider sent, shortened for the log."""
    try:
        payload = response.json()
    except ValueError:
        return response.text[:REASON_LOG_CHARS]
    if isinstance(payload, list) and payload:
        payload = payload[0]
    error = payload.get("error") if isinstance(payload, dict) else None
    if isinstance(error, dict) and error.get("message"):
        return str(error["message"])[:REASON_LOG_CHARS]
    return str(payload)[:REASON_LOG_CHARS]


def _message_for_status(status: int) -> str:
    if status == HTTPStatus.TOO_MANY_REQUESTS:
        return "The AI model is getting too many requests. Wait a minute and try again."
    if status == HTTPStatus.SERVICE_UNAVAILABLE:
        return "The AI model is busy right now. Try again in a minute."
    return f"The AI model returned an error (HTTP {status}). Try again."


def _first_message(payload: Any) -> Message:
    try:
        message = payload["choices"][0]["message"]
    except (KeyError, IndexError, TypeError) as error:
        raise ModelCallError("The AI model sent an empty reply. Try again.") from error
    if not isinstance(message, dict):
        raise ModelCallError("The AI model sent an empty reply. Try again.")
    # Some gateways omit the role on replies; the next request needs it.
    message.setdefault("role", "assistant")
    return message


def get_chat_model(settings: Annotated[Settings, Depends(get_settings)]) -> ChatModel:
    """The configured model. Tests override this dependency with a scripted fake.

    Raises:
        AgentUnavailableError: no API key is configured.
    """
    return OpenAICompatibleModel(settings)


def get_vision_model(settings: Annotated[Settings, Depends(get_settings)]) -> VisionModel:
    """The configured model for reading photos. Tests override this with a fake.

    Raises:
        AgentUnavailableError: no API key or no vision model is configured.
    """
    if not settings.can_read_quotes:
        raise AgentUnavailableError("Reading photos isn't set up on this server.")
    return OpenAICompatibleModel(settings)


Model = Annotated[ChatModel, Depends(get_chat_model)]
