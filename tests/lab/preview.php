<?php
// Isolated WordPress only: when and how the live preview assets are loaded.
if (PHP_SAPI !== 'cli') exit;
$_SERVER['HTTP_HOST'] = 'localhost';
$_SERVER['HTTPS'] = 'on';
$_SERVER['REQUEST_URI'] = '/';
require $argv[1].'/wp-load.php';
if (wp_get_environment_type() !== 'local' || !defined('WP_HTTP_BLOCK_EXTERNAL') || !WP_HTTP_BLOCK_EXTERNAL) exit(2);
require_once ABSPATH.'wp-admin/includes/admin.php';
use RedaksiID\Plugin;
$checks = [];
function ok($name, $result) { global $checks; if (!$result) throw new RuntimeException($name); $checks[] = $name; }
$previous = get_option('redaksi_id_settings');
// Run the front-end enqueue for the given settings and report what was queued.
$front = static function (array $settings) {
    update_option('redaksi_id_settings', $settings + ['hosts' => [], 'notice' => 'Uji']);
    global $wp_scripts, $wp_styles;
    $wp_scripts = new WP_Scripts();
    $wp_styles = new WP_Styles();
    do_action('wp_enqueue_scripts');
    $config = null;
    if (wp_script_is('redaksi-id-preview', 'enqueued')) {
        $before = implode("\n", (array) $wp_scripts->get_data('redaksi-id-preview', 'before'));
        if (preg_match('/window\.redaksiIdPreview = (\{.*\});/s', $before, $m)) $config = json_decode($m[1], true);
    }
    return ['script' => wp_script_is('redaksi-id-preview', 'enqueued'), 'engine' => wp_script_is('redaksi-id-engine', 'enqueued'),
        'style' => wp_style_is('redaksi-id-preview', 'enqueued'), 'config' => $config,
        'deps' => $wp_scripts->registered['redaksi-id-preview']->deps ?? [], 'footer' => $wp_scripts->get_data('redaksi-id-preview', 'group')];
};
try {
    // 1. Off by default.
    ok('default_off', Plugin::settings()['preview'] === false || !isset(get_option('redaksi_id_settings')['preview']));
    $r = $front(['mode' => 'redaksi']);
    ok('off.not_loaded', !$r['script'] && !$r['engine'] && !$r['style']);

    // 2. On in Redaction mode: engine, script and style, in the footer, with a JSON config.
    $r = $front(['mode' => 'redaksi', 'preview' => true, 'custom_labels' => ['Nomor anggota'], 'names' => false]);
    ok('on.loaded', $r['script'] && $r['engine'] && $r['style']);
    ok('on.depends_on_engine', in_array('redaksi-id-engine', $r['deps'], true));
    ok('on.footer', (int) $r['footer'] === 1);
    ok('on.config', is_array($r['config']) && $r['config']['selector'] === Plugin::PREVIEW_SELECTOR
        && $r['config']['names'] === false && $r['config']['labels'] === ['Nomor anggota'] && str_contains($r['config']['other'], '%d'));
    // The panel reports local detection; it must not promise how this chat sends the message.
    ok('on.honest_wording', str_contains($r['config']['note'], 'cannot confirm') && !str_contains($r['config']['other'], 'will be masked'));

    // 3. Monitor mode forwards original data, so a "will be masked" preview would be wrong.
    $r = $front(['mode' => 'monitor', 'confirm_monitor' => true, 'preview' => true]);
    ok('monitor.not_loaded', !$r['script']);

    // 4. A custom selector is passed as data, never as code.
    $r = $front(['mode' => 'redaksi', 'preview' => true, 'preview_selector' => '#chat textarea</script><script>alert(1)</script>']);
    global $wp_scripts;
    $inline = implode("\n", (array) $wp_scripts->get_data('redaksi-id-preview', 'before'));
    ok('selector.escaped', !str_contains($inline, '</script>') && is_array($r['config']));
    $r = $front(['mode' => 'redaksi', 'preview' => true, 'preview_selector' => '  .my-chat textarea  ']);
    ok('selector.custom', $r['config']['selector'] === '.my-chat textarea');
    $r = $front(['mode' => 'redaksi', 'preview' => true, 'preview_selector' => '']);
    ok('selector.empty_default', $r['config']['selector'] === Plugin::PREVIEW_SELECTOR);
    ok('selector.length', strlen(Plugin::settings_from(['preview_selector' => str_repeat('a', 400)])['preview_selector']) <= 300);

    // 5. Assets exist and the admin page offers the setting.
    foreach (['engine.js', 'preview.js', 'preview.css'] as $file) ok("asset.$file", is_readable(WP_PLUGIN_DIR."/redaksi-id/assets/$file"));
    wp_set_current_user(1);
    add_filter('override_load_textdomain', static fn($skip, $domain) => $domain === 'redaksi-id' ? true : $skip, 10, 2);
    unload_textdomain('redaksi-id');
    // The front-end request does not load the admin screen; load it here to render it.
    require_once WP_PLUGIN_DIR.'/redaksi-id/admin.php';
    ob_start(); RedaksiID\dashboard(); $html = ob_get_clean();
    ok('admin.rendered', str_contains($html, 'name="preview"') && str_contains($html, 'name="preview_selector"'));
    echo json_encode(['scope' => 'local', 'wordpress' => get_bloginfo('version'), 'checks' => count($checks), 'passed' => $checks], JSON_PRETTY_PRINT), "\n";
} finally {
    update_option('redaksi_id_settings', $previous);
}
