"""A chat model behind any OpenAI-compatible chat completions endpoint (Gemini by default)."""

from __future__ import annotations

import logging
from typing import Annotated, Any, Protocol

import httpx
from fastapi import Depends

from app.config.settings import Settings, get_settings
from app.shared.errors import DomainError

logger = logging.getLogger("claimdesk.agents")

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


class OpenAICompatibleModel:
    """Calls ``POST {base_url}/chat/completions`` with tool definitions.

    The assistant message is returned exactly as received. Gemini attaches thought
    signatures to tool calls and validates them on the next request, so the history
    must carry those messages back unchanged.
    """

    def __init__(
        self,
        settings: Settings,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        if not settings.llm_api_key:
            raise AgentUnavailableError("The AI assistant isn't set up on this server.")
        self._api_key = settings.llm_api_key
        self._url = f"{settings.llm_base_url.rstrip('/')}/chat/completions"
        self._model = settings.llm_model
        self._timeout_seconds = settings.llm_timeout_seconds
        self._transport = transport

    def complete(self, messages: list[Message], tools: list[ToolSchema]) -> Message:
        """Ask the model for its next message.

        Raises:
            ModelCallError: network failure, an error status, or a reply with no message.
        """
        body: dict[str, Any] = {"model": self._model, "messages": messages}
        if tools:
            body.update(tools=tools, tool_choice="auto")
        try:
            with httpx.Client(timeout=self._timeout_seconds, transport=self._transport) as client:
                response = client.post(
                    self._url,
                    json=body,
                    headers={"Authorization": f"Bearer {self._api_key}"},
                )
                response.raise_for_status()
        except httpx.HTTPStatusError as error:
            logger.warning("Model call failed with HTTP %s", error.response.status_code)
            raise ModelCallError(
                f"The AI model returned an error (HTTP {error.response.status_code}). Try again."
            ) from error
        except httpx.RequestError as error:
            logger.warning("Model call failed: %s", type(error).__name__)
            raise ModelCallError("Couldn't reach the AI model. Try again.") from error
        return _first_message(response.json())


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


Model = Annotated[ChatModel, Depends(get_chat_model)]
