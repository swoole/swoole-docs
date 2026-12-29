<!DOCTYPE html>
<html lang="<?=$lang?>">
<head>
    <meta charset="UTF-8">
    <title>Swoole 6.3 (<?=$title?>)</title>
    <meta http-equiv="X-UA-Compatible" content="IE=edge,chrome=1"/>
    <meta name="description" content="<?=$description?>">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, minimum-scale=1.0">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <link rel="apple-touch-icon" href="/_images/icons/touch-icon-192x192.png">
    <link rel="manifest" href="/zh-cn/manifest.json">
    <link rel="stylesheet" href="/resource/css/vue.css">
    <link rel="stylesheet" href="/resource/css/style.css?20210921">
</head>
<body>
<div id="app"></div>
<script src="/resource/js/docsify.min.js"></script>
<script src="/resource/js/prism-php.min.js"></script>
<script src="/resource/js/pangu.min.js"></script>
<script>
    window.$docsify = {
        name: 'Swoole 6.3',
        logo: '../_images/swoole-logo.svg',
        loadSidebar: true,
        loadNavbar: true,
        cornerExternalLinkTarget: '_self',
        subMaxLevel: 3,
        themeColor: '#5C9DFF',
        mergeNavbar: true,
        auto2top: true,
        search: {
            depth: 6,
            noData: '<?=$noData?>',
            paths: 'auto',
            placeholder: '<?=$search?>',
            hideOtherSidebarContent: true
        },
        alias: {
            '/process': '/process/process.md',
            '/process_pool': '/process/process_pool.md',
        },
        ad: <?php if ($lang === 'zh-cn'): ?>null<?php else: ?>{
            'image': 'https://wenda-1252906962.file.myqcloud.com/images/ad/crmeb-3.jpg',
            'link': 'https://github.crmeb.net/u/Swoole'
        }<?php endif ?>,
        formatUpdated: '{YYYY}-{MM}-{DD} {HH}:{mm}',
        plugins: [
            function (hook, vm) {
                hook.beforeEach(function (html) {
                    return '<?=$updated?> {docsify-updated} · [<?=$feedback?>](https://github.com/swoole/docs/issues/new)\n\n' + html
                })

                hook.afterEach(function (html) {
                    if (!window.$docsify.ad) {
                        return html
                    }
                    const top = [
                        '<div class="wiki-resource" style="padding: 0px 0px 20px;">' +
                        '<a href="' + window.$docsify.ad.link + '" target="_blank">' +
                        '<img src="' + window.$docsify.ad.image + '"><span style="position: absolute;right: 15px;"><img src="/_images/ico.png"></span></a>' +
                        '</div>'
                    ].join('');

                    const bottom = [
                        '<br/>',
                        '<div class="wiki-resource">' +
                        '<a href="' + window.$docsify.ad.link + '" target="_blank">' +
                        '<img src="' + window.$docsify.ad.image + '"><span style="position: absolute;right: 15px;"><img src="/_images/ico.png"></span></a>' +
                        '</div>'
                    ].join('');

                    return top + html + bottom
                })

                hook.doneEach(function () {
                    pangu.spacingElementByClassName('content')
                    if (document.location.hash !== '#/') document.title += ' | Swoole Documents'
                })
            }
        ]
    }
</script>
<script src="/resource/js/docsify-copy-code.min.js"></script>
<script src="/resource/js/search.min.js"></script>
<script src="/resource/js/docsify-pagination.min.js"></script>
<script>
    var _hmt = _hmt || [];
    (function () {
        var hm = document.createElement("script");
        hm.src = "https://hm.baidu.com/hm.js?4967f2faa888a2e52742bebe7fcb5f7d";
        var s = document.getElementsByTagName("script")[0];
        s.parentNode.insertBefore(hm, s);
    })();
    if (typeof navigator.serviceWorker !== 'undefined') {
        navigator.serviceWorker.register('sw.js')
    }
</script>
</body>
</html>
