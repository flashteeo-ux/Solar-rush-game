import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const licenses = ['three', '@fontsource/barlow', '@fontsource/barlow-condensed']
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
export default defineConfig({
  publicDir: false,
  plugins: [
    {
      name: 'offline-notices',
      transformIndexHtml(html) {
        return html.replace(
          '</body>',
          '<template id="licenses"><pre>' + licenses + '</pre></template></body>'
        )
      }
    },
    viteSingleFile()
  ],
  build: { target: 'es2022' }
})
