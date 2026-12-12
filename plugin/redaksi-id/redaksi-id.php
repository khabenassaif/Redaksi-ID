<?php
/**
 * Plugin Name: Redaksi-ID
 * Description: Saring data pribadi pada permintaan AI melalui WordPress HTTP API.
 * Version: 0.1.0
 * Requires at least: 6.5
 * Requires PHP: 8.0
 * License: GPL v2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: redaksi-id
 * Domain Path: /languages
 */
namespace RedaksiID;
defined('ABSPATH') || exit;
require_once __DIR__ . '/Filter.php';

final class Plugin {
    public const HOSTS = ['api.openai.com','api.anthropic.com','generativelanguage.googleapis.com'];
    private static array $maps = [];

    public static function install(): void {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $table = $wpdb->prefix . 'redaksi_id_log';
        dbDelta("CREATE TABLE $table (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            waktu datetime NOT NULL,
            host varchar(253) NOT NULL,
            mode varchar(10) NOT NULL,
            event varchar(18) NOT NULL,
            counts text NOT NULL,
            PRIMARY KEY  (id)
        ) " . $wpdb->get_charset_collate() . ';');
        add_option('redaksi_id_settings', ['mode'=>'redaksi','hosts'=>[],'notice'=>self::notice()]);
    }
    public static function settings(): array {
        return get_option('redaksi_id_settings', []) + ['mode'=>'redaksi','hosts'=>[],'notice'=>self::notice()];
    }
    public static function notice(): string {
        return __('Pertanyaan Anda diproses oleh layanan AI yang mungkin berada di luar Indonesia. Hindari memasukkan data pribadi seperti NIK, nomor HP, atau nomor kartu.', 'redaksi-id');
    }
    public static function log(string $host, string $mode, string $event, array $counts = []): void {
        global $wpdb;
        $saved = $wpdb->insert($wpdb->prefix . 'redaksi_id_log', [
            'waktu'=>current_time('mysql',true),'host'=>$host,'mode'=>$mode,
            'event'=>$event,'counts'=>wp_json_encode($counts)
        ]);
        if (!$saved) update_option('redaksi_id_log_failed',1,false);
    }
    public static function request(array $args, string $url): array {
        $host = strtolower(rtrim((string)wp_parse_url($url, PHP_URL_HOST),'.'));
        $settings = self::settings();
        if (!in_array($host, array_merge(self::HOSTS, $settings['hosts']), true)) return $args;
        $mode = $settings['mode'];
        $original = $args;
        try {
            $filter = new Filter();
            $body = $args['body'] ?? null;
            $result = $filter->body($body);
            if ($mode === 'redaksi' && $filter->counts()) {
                $args['body'] = $result;
                if (!empty($args['blocking']) && empty($args['stream'])) {
                    $id = wp_generate_uuid4();
                    $args['_redaksi_id'] = $id;
                    self::$maps[$id] = [$filter,$host];
                }
            }
            self::log($host,$mode,'request',$filter->counts());
        } catch (\Throwable $error) {
            self::log($host,$mode,'filter_error');
            if ($mode === 'monitor') return $original;
            // Fail closed. Clear the outgoing body even before the preflight filter.
            $args['body'] = '';
            $args['_redaksi_stop'] = true;
        }
        return $args;
    }
    public static function before($pre, array $args) {
        if (!empty($args['_redaksi_stop'])) return new \WP_Error('redaksi_id',__('Penyaringan gagal. Permintaan tidak dikirim.', 'redaksi-id'));
        return $pre === false ? false : self::response($pre,$args);
    }
    public static function response($response, array $args) {
        $id = $args['_redaksi_id'] ?? '';
        if (!isset(self::$maps[$id])) return $response;
        [$filter,$host] = self::$maps[$id];
        unset(self::$maps[$id]);
        if (is_wp_error($response) || empty($response['body'])) return $response;
        try {
            $response['body'] = $filter->body($response['body'],true);
        } catch (\Throwable $error) {
            self::log($host,'redaksi','response_error');
        }
        return $response;
    }
    public static function cleanup($result, $context, $class, $args): void {
        if (is_wp_error($result)) unset(self::$maps[$args['_redaksi_id'] ?? '']);
    }
}

register_activation_hook(__FILE__, [Plugin::class,'install']);
add_action('init', static function () {
    load_plugin_textdomain('redaksi-id', false, dirname(plugin_basename(__FILE__)) . '/languages');
    add_shortcode('redaksi_id_notice',static function () {
        return '<aside class="redaksi-id-notice">' . nl2br(esc_html(Plugin::settings()['notice'])) . '</aside>';
    });
});
add_filter('http_request_args',[Plugin::class,'request'],PHP_INT_MAX,2);
add_filter('pre_http_request',[Plugin::class,'before'],PHP_INT_MAX,2);
add_filter('http_response',[Plugin::class,'response'],1,2);
add_action('http_api_debug',[Plugin::class,'cleanup'],10,4);
if (is_admin()) require_once __DIR__ . '/admin.php';
