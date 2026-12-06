import { expect, test } from 'vitest'
import { toJsLiteral } from '../vite/articles.ts'

const hostile = {
  title: '</script><script>alert(1)</script>',
  description: '"); alert(1); ("\u2028\u2029 */ //',
  path: '/content/articles/a.mdx',
}

test('evaluates back to the original value', () => {
  expect(new Function(`return ${toJsLiteral(hostile)}`)()).toEqual(hostile)
})

test('leaves no character that could break out of generated code', () => {
  expect(toJsLiteral(hostile)).not.toMatch(/[<>/\u2028\u2029]/)
})
