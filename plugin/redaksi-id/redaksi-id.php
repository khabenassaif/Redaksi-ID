<?php
/**
 * Plugin Name: Redaksi-ID
 * Description: Saring data pribadi pada permintaan AI melalui WordPress HTTP API.
 * Version: 0.1.2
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
require_once __DIR__ . '/Guard.php';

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
        $s = (array)get_option('redaksi_id_settings', []) + ['mode'=>'redaksi','hosts'=>[],'notice'=>self::notice()];
        if ($s['mode'] !== 'monitor') $s['mode'] = 'redaksi';
        if (!is_array($s['hosts'])) $s['hosts'] = [];
        $s['restore_contact'] = ($s['restore_contact']??false) === true;
        // Legacy Monitor installations need explicit reconfirmation after the safety upgrade.
        if ($s['mode']==='monitor' && ($s['confirm_monitor']??false)!==true) $s['mode']='redaksi';
        return $s;
    }
    public static function notice(): string {
        return __('Pertanyaan Anda diproses oleh layanan AI yang mungkin berada di luar Indonesia. Hindari memasukkan data pribadi seperti NIK, nomor HP, atau nomor kartu.', 'redaksi-id');
    }
    public static function log(string $host, string $mode, string $event, array $counts = []): void {
        global $wpdb;
        // Constrain all fields at the database boundary, including external calls.
        if (!in_array($event, ['mode','request','filter_error','response_error','transport','input_guard','output_guard','contact_policy'], true)
            || !in_array($mode, ['monitor','redaksi'], true)) return;
        if ($host !== '' && (!filter_var($host,FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME)
            || !in_array($host, array_merge(self::HOSTS,self::settings()['hosts']), true))) return;
        $counts = array_filter(array_intersect_key($counts,array_flip(['HP','EMAIL','NIK','NPWP','KARTU'])),
            static fn($v) => is_int($v) && $v > 0);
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
        // Apply transport policy even when Monitor passes the unmodified body.
        unset($args['_redaksi_id'], $args['_redaksi_stop'], $args['_redaksi_guard']);
        $args['redirection'] = $args['_redirection'] = 0;
        $args['sslverify'] = true;
        $args['sslcertificates'] = ABSPATH . WPINC . '/certificates/ca-bundle.crt';
        $args['cookies'] = [];
        $headers = $args['headers'] ?? [];
        if (is_string($headers)) $headers = \WP_Http::processHeaders($headers, $url)['headers'];
        if ($headers instanceof \Traversable) $headers = iterator_to_array($headers);
        $safe = is_array($headers) && strtolower((string)wp_parse_url($url, PHP_URL_SCHEME)) === 'https'
            && wp_parse_url($url, PHP_URL_USER) === null;
        $encoded = false;
        $args['headers'] = [];
        foreach ((array)$headers as $name=>$value) {
            if (!is_string($name) || !is_scalar($value) || strpbrk($name.(string)$value, "\r\n") !== false) {
                $safe = false;
                break;
            }
            $key = strtolower(trim($name));
            if (in_array($key,['cookie','cookie2','content-length','host'],true)) continue;
            if ($key === 'content-encoding' && strtolower(trim((string)$value)) !== 'identity') $encoded = true;
            if ($key === 'content-type' && is_string($args['body'] ?? null)
                && preg_match('~^(?:application/x-www-form-urlencoded|multipart/|application/octet-stream)~i',trim((string)$value))) $encoded = true;
            $args['headers'][$name] = $value;
        }
        if (!$safe) {
            self::log($host,$mode,'transport');
            return ['_redaksi_stop'=>true,'body'=>'','headers'=>[]] + $args;
        }
        $original = $args;
        try {
            $protect=$mode==='redaksi';
            $recover=$protect && $settings['restore_contact'];
            $filter = new Filter($recover);
            $body = $args['body'] ?? null;
            if ($encoded || (is_string($body) && strlen($body)>1048576)) throw new \RuntimeException('format');
            if ($protect && $body!==null && $body!=='') {
                if (!empty($args['stream']) || preg_match('~:streamGenerateContent(?:/|$)~i',(string)wp_parse_url($url,PHP_URL_PATH)))
                    throw new \DomainException('stream');
                Guard::input($body);
                $args['_redaksi_guard']=$host;
            }
            $result = $filter->body($body);
            if ($protect && $filter->counts()) {
                $args['body'] = $result;
                if ($recover && !empty($args['blocking'])) {
                    $contacts=Guard::recovery($result,$filter);
                    if ($contacts) {
                        $id=wp_generate_uuid4();
                        $args['_redaksi_id']=$id;
                        self::$maps[$id]=[$contacts,$host];
                    }
                }
            }
            self::log($host,$mode,'request',$filter->counts());
        } catch (\Throwable $error) {
            unset(self::$maps[$args['_redaksi_id'] ?? ''], $args['_redaksi_id']);
            self::log($host,$mode,$error instanceof \DomainException?'input_guard':'filter_error');
            if ($mode === 'monitor') return $original;
            // Fail closed. Clear the outgoing body even before the preflight filter.
            $args['body'] = '';
            $args['headers'] = [];
            $args['_redaksi_stop'] = true;
        }
        return $args;
    }
    public static function before($pre, array $args) {
        if (!empty($args['_redaksi_stop'])) return new \WP_Error('redaksi_id',__('Penyaringan gagal. Permintaan tidak dikirim.', 'redaksi-id'));
        return $pre === false ? false : self::response($pre,$args);
    }
    public static function response($response, array $args) {
        $host=$args['_redaksi_guard']??'';
        if (!is_string($host)||$host==='') return $response;
        $id=$args['_redaksi_id']??'';
        $map=self::$maps[$id]??null;
        unset(self::$maps[$id]);
        if (is_wp_error($response) || !isset($response['body']) || $response['body']==='') return $response;
        try {
            $ok=($response['response']['code']??0)===200;
            $contacts=$ok && $map && $map[1]===$host?$map[0]:[];
            $filtered=Guard::output($response['body'],$contacts);
            if ($filtered!==$response['body']) {
                $response['body']=$filtered;
                // Do not leave a second unfiltered copy available through WP_HTTP_Requests_Response.
                if (isset($response['http_response']) && is_callable([$response['http_response'],'set_data']))
                    $response['http_response']->set_data($filtered);
            }
        } catch (\Throwable $error) {
            self::log($host,'redaksi','output_guard');
            return new \WP_Error('redaksi_output',__('Balasan dibatasi oleh kebijakan privasi.', 'redaksi-id'));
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
