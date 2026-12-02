import { describe, expect, it } from 'vitest'

import decode from './decode'
import { Project } from './proto'
import { createPrefix } from './utils'

describe('sbf decode', () => {
  it('decodes the int64 project id as a plain number', () => {
    const id = 1796226084421
    const payload = Project.encode({ id, name: 'Test' }).finish()
    const prefix = createPrefix()
    const buffer = new Uint8Array(prefix.length + payload.length)
    buffer.set(prefix)
    buffer.set(payload, prefix.length)

    const project = decode(buffer.buffer)

    expect(project.id).toBe(id)
  })
})
