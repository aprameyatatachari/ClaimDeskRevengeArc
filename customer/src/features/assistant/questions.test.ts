import { describe, expect, it } from 'vitest'

import { composeAnswers, splitQuestions } from './questions'

describe('splitQuestions', () => {
  it('separates the intro from the questions, in order', () => {
    const reply =
      'Sorry to hear that. A few questions:\nQ: When did it happen?\nQ: Where is the car now?'

    expect(splitQuestions(reply)).toEqual({
      intro: 'Sorry to hear that. A few questions:',
      questions: ['When did it happen?', 'Where is the car now?'],
    })
  })

  it('accepts the ways models number questions', () => {
    const reply = 'Q1: First?\nq. Second?\nQ) Third?'

    expect(splitQuestions(reply).questions).toEqual(['First?', 'Second?', 'Third?'])
  })

  it('leaves a reply without questions alone', () => {
    expect(splitQuestions('Claim CL-0120 is filed.')).toEqual({
      intro: 'Claim CL-0120 is filed.',
      questions: [],
    })
  })

  it('does not treat words starting with q as questions', () => {
    expect(splitQuestions('Quick check: all good.').questions).toEqual([])
  })
})

describe('composeAnswers', () => {
  it('numbers each answer under its question', () => {
    expect(composeAnswers(['When?', 'Where?'], ['Yesterday', 'At home'])).toBe(
      '1. When?\nAnswer: Yesterday\n\n2. Where?\nAnswer: At home',
    )
  })

  it('sends a single answer as it is', () => {
    expect(composeAnswers(['Shall I file this?'], ['Yes'])).toBe('Yes')
  })
})
