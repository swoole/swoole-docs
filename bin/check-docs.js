// Check the hand-written Docsify navigation without generating a new sidebar.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = path.join(__dirname, '..', 'public')

// Match standalone API declarations in PHP fences. Leave executable examples
// and translated comments alone. Method order can differ across translations.
function signatures(page) {
    const result = []
    const blocks = page.matchAll(/^[ \t]*\x60{3}php[ \t]*\n([\s\S]*?)^[ \t]*\x60{3}/gmi)
    const declaration = /^(?:\\?Swoole\\[\w\\]+(?:->|::)\w+|function (?:swoole_\w+|ssh2_\w+|request|post|get))\([^()]*\)(?:: [\w\\|?]+)?$/
    for (const [, code] of blocks) {
        for (const line of code.split('\n')) {
            const signature = line.trim().replace(/;$/, '')
            if (declaration.test(signature) && /(?:\): |__construct\()/.test(signature)) {
                result.push(signature)
            }
        }
    }
    return result.sort()
}

// Compare complete PHP examples, allowing translated comment lines and indentation.
function examples(page) {
    const blocks = page.matchAll(/^[ \t]*\x60{3}php[ \t]*\n(<\?php\b[\s\S]*?)^[ \t]*\x60{3}/gmi)
    return Array.from(blocks, ([, code]) => code.split('\n')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('//'))
        .join('\n'))
}

// The headings are translated. The index, group IDs and extension messages
// must still describe the same constants in the same order.
function errorGroups(page, language) {
    const index = [...page.matchAll(/^\| `(\d+)–(\d+)` \| \[.+?\]\(\/other\/errno\?id=(error-[\w-]+)\)/gm)]
        .map(([, first, last, id]) => [id, first, last])
    const groups = new Map()
    const names = new Set()
    for (const section of page.split(/^### /m).slice(1)) {
        const id = section.match(/^[^\n]+ :id=(error-[\w-]+)\n/)?.[1]
        if (!id) continue
        assert(!groups.has(id), language + ' has a duplicate error group ' + id)
        const rows = [...section.matchAll(/^\| `(SWOOLE_ERROR_\w+)` \| (\d+) \| `([^`\n]+)` \|$/gm)]
        assert(rows.length, language + ' has an empty error group ' + id)
        groups.set(id, rows.map(([, name, value, message]) => {
            assert(!names.has(name), language + ' repeats ' + name)
            names.add(name)
            return [name, value, message]
        }))
    }
    assert(groups.size, language + ' has no Swoole error groups')
    const ranges = [...groups].map(([id, rows]) => [id, rows[0][1], rows[rows.length - 1][1]])
    assert.deepEqual(index, ranges, language + ' error index does not match the tables')
    return groups
}

function checkLanguage(language) {
    const dir = path.join(root, language)
    const read = file => fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n')
    const routes = [...read('_sidebar.md').matchAll(/\]\(([^)]+\.md)\)/g)].map(match => match[1])
    assert(routes.length > 0, language + ' has no sidebar entries')
    assert.equal(new Set(routes).size, routes.length, language + ' has duplicate sidebar entries')

    const declarations = new Map()
    const scripts = new Map()
    for (const route of routes) {
        const page = read(route)
        const label = language + '/' + route
        assert(page.trim(), label + ' is empty')
        assert.equal((page.match(/^[ \t]*```/gm) || []).length % 2, 0, label + ' has an unmatched code fence')
        declarations.set(route, signatures(page))
        scripts.set(route, examples(page))
    }
    const navbar = read('_navbar.md')
    const menu = [...navbar.matchAll(/\]\(\/([^/]+)\//g)].map(match => match[1])
    assert.deepEqual(menu, ['zh-cn', 'en'])
    assert(!read('index.html').includes('swoole/docs/edit/'), language + ' still links to the editor')
    const errors = errorGroups(read('other/errno.md'), language)
    const ini = [...read('other/config.md').matchAll(/^\| `swoole\.\w+` \| `[^\n`]+` \| `PHP_INI_\w+`/gm)]
        .map(match => match[0])
    assert(ini.length, language + ' has no INI defaults')
    const settings = new Map()
    for (const file of ['server/setting.md', 'http_server.md', 'websocket_server.md']) {
        const keys = [...read(file).matchAll(/^### ([a-z][a-z0-9]*_[a-z0-9_]+)\b/gm)]
            .map(match => match[1]).sort()
        assert(keys.length, language + '/' + file + ' has no setting headings')
        assert.equal(new Set(keys).size, keys.length, language + '/' + file + ' repeats a setting heading')
        settings.set(file, keys)
    }
    return { routes, declarations, scripts, errors, ini, settings }
}

const zh = checkLanguage('zh-cn')
const en = checkLanguage('en')
assert.deepEqual(en.errors, zh.errors, 'Swoole error groups or constants differ between languages')
assert.deepEqual(en.ini, zh.ini, 'INI directives, defaults or modes differ between languages')
assert.deepEqual(en.settings, zh.settings, 'Server setting headings differ between languages')
assert.deepEqual(en.routes, zh.routes, 'The two sidebars must list the same pages in the same order')
let count = 0
let exampleCount = 0
for (const route of zh.routes) {
    const expected = zh.declarations.get(route)
    const actual = en.declarations.get(route)
    assert.deepEqual(actual, expected, route + ' has different PHP signatures in English and Chinese')
    count += expected.length
    assert.deepEqual(en.scripts.get(route), zh.scripts.get(route), route + ' has different PHP examples in English and Chinese')
    exampleCount += zh.scripts.get(route).length
}
console.log(`Verified ${zh.routes.length} pages, ${count} PHP signatures and ${exampleCount} complete PHP examples per language.`)
