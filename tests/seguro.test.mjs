import test from 'node:test'; import assert from 'node:assert';
import { marked } from 'marked';
import { enderecoSeguro } from '../src/seguro.js';

test('HTML da IA não vira elemento e links perigosos saem', () => {
  const h = marked.parse('oi <img src=x onerror=alert(1)>\n\n<script>alert(2)</script>\n\n[a](javascript:alert(3)) [b](javascript&colon;alert(4))');
  assert.ok(!/<img|<script/i.test(h), h);
  assert.ok(!/href="javascript/i.test(h), h);
  for (const ok of ['prints/a.png', 'C:\\j\\a.png', 'https://x.y', '#topo']) assert.ok(enderecoSeguro(ok), ok);
  for (const ruim of ['javascript:x', ' JavaScript:x', 'vbscript:x', 'data:text/html,x']) assert.ok(!enderecoSeguro(ruim), ruim);
  assert.match(marked.parse('![p](prints/a.png) **b**'), /<img src="prints\/a.png"/);
});
