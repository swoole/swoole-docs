<?php
$publicDir = dirname(__DIR__) . '/public';
$languages = [
    'zh-cn' => ['简体中文', 'Swoole 6.3 中文手册', '没有找到结果', '输入关键词搜索', '更新于', '反馈问题'],
    'en' => ['English', 'Swoole 6.3 documentation', 'No results', 'Search the docs', 'Updated', 'Report an issue'],
];

$navbar = "* 语言 / Language\n";
foreach ($languages as $lang => [$title]) {
    $navbar .= "    * [$title](/$lang/ \":ignore\")\n";
}

foreach ($languages as $lang => [$title, $description, $noData, $search, $updated, $feedback]) {
    ob_start();
    include __DIR__ . '/index-tpl.php';
    $html = ob_get_clean();
    file_put_contents("$publicDir/$lang/index.html", $html);
    file_put_contents("$publicDir/$lang/_navbar.md", $navbar);
}
