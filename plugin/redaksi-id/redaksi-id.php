<?php
/**
 * Plugin Name: Redaksi-ID
 * Description: Masks personal data in AI requests sent through the WordPress HTTP API, before they leave the site.
 * Version: 0.7.0
 * Requires at least: 6.8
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
require_once __DIR__ . '/api.php';

final class Plugin {
    public const HOSTS = ['api.openai.com','api.anthropic.com','generativelanguage.googleapis.com'];
    /** Bump when the log table changes; Plugin::upgrade() runs dbDelta for older installations. */
    public const DB_VERSION = '3';
    /** Fixed words only, so the log never holds message content. */
    public const REASONS = ['stream','tools','secret','policy','active','format','size','error'];
    public const LOG_DAYS = 90;
    public const VERSION = '0.7.0';
    /** Request controls and message structure: masking them would change what the request does, not hide data. */
    public const PROTOCOL_FIELDS = ['stream','streamoptions','tools','toolchoice','functions','functioncall','paralleltoolcalls','model','messages','role','type','content','contents','parts','input','system','n','temperature','topp','topk','maxtokens','maxoutputtokens','maxcompletiontokens','stop','stopsequences','responseformat','generationconfig','presencepenalty','frequencypenalty','seed','logprobs','toplogprobs','logitbias','user','metadata','store','reasoning','reasoningeffort','thinking','modalities','audio','prediction','servicetier','candidatecount','safetysettings','systeminstruction','instructions','previousresponseid','truncation','include','toolconfig','cachedcontent'];
    /** Chat fields of AI Engine, plus any field the site owner marks with data-redaksi-preview. Not AI Puffer: see direct_chatbot(). */
    public const PREVIEW_SELECTOR = '.mwai-input textarea, .mwai-input-text textarea, [data-redaksi-preview]';
    /** Request paths that look like a chat or generation API, used only to warn about unlisted hosts. */
    private const AI_PATH = '~(?:/chat/completions|/v1/completions|/v1/messages|/v1/responses|:(?:stream)?generatecontent)(?:/|$)~i';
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
            reason varchar(12) NOT NULL DEFAULT '',
            PRIMARY KEY  (id),
            KEY waktu (waktu)
        ) " . $wpdb->get_charset_collate() . ';');
        // A fresh installation (no settings yet) does not adopt the rule copy of a deleted one: its settings
        // carry empty rule keys, so settings() never falls back to the copy, even if deleting it fails.
        if (get_option('redaksi_id_settings', null) === null) delete_option('redaksi_id_rules');
        // No notice is stored: settings() supplies the default in the language of each request.
        add_option('redaksi_id_settings', ['mode'=>'redaksi','hosts'=>[],'custom_labels'=>[],'custom_fields'=>[]]);
        self::ensure_copy();
        // dbDelta() does not report a failed ALTER; a later load retries while the version stays old.
        if (self::has_reason()) update_option('redaksi_id_db', self::DB_VERSION, false);
        self::schedule();
    }
    private static function has_reason(): bool {
        global $wpdb;
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- schema check on the plugin's own log table.
        return (bool) $wpdb->get_var($wpdb->prepare('SHOW COLUMNS FROM %i LIKE %s', $wpdb->prefix.'redaksi_id_log', 'reason'));
    }
    /** Activation does not run on plugin updates, so check the table version and the cleanup job on each load. */
    public static function upgrade(): void {
        if (get_option('redaksi_id_db') !== self::DB_VERSION) self::install();
        else self::schedule();
        self::ensure_copy();
    }
    /**
     * Keep a copy of the custom rules outside the settings (see settings()). Created at install and on the
     * first load after an upgrade, so a later save that leaves the rules alone writes only the settings row.
     */
    private static function ensure_copy(): void {
        if (get_option('redaksi_id_rules', null) !== null) return;
        $s = self::settings();
        // Autoloaded: it is small and checked on every load, so it must not cost a query of its own.
        add_option('redaksi_id_rules', ['labels' => $s['custom_labels'], 'fields' => $s['custom_fields']], '', true);
    }
    private static function schedule(): void {
        if (!wp_next_scheduled('redaksi_id_prune')) wp_schedule_event(time() + HOUR_IN_SECONDS, 'daily', 'redaksi_id_prune');
    }
    public static function deactivate(): void {
        wp_clear_scheduled_hook('redaksi_id_prune');
    }
    public static function log_days(): int {
        return max(1, (int) apply_filters('redaksi_id_log_days', self::LOG_DAYS));
    }
    /** Remove log rows older than the retention period, in bounded batches. */
    public static function prune(): void {
        global $wpdb;
        $cutoff = gmdate('Y-m-d H:i:s', time() - self::log_days() * DAY_IN_SECONDS);
        for ($i = 0; $i < 20; $i++) {
            // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- retention cleanup of the plugin's own log table.
            $deleted = $wpdb->query($wpdb->prepare('DELETE FROM %i WHERE waktu < %s LIMIT 5000', $wpdb->prefix.'redaksi_id_log', $cutoff));
            if (!$deleted || $deleted < 5000) break;
        }
    }
    /** Remember an unlisted host that received an AI-looking request. Host name and time only. */
    private static function unlisted(string $host, string $url): void {
        if (!preg_match(self::AI_PATH, (string) wp_parse_url($url, PHP_URL_PATH))) return;
        if (!filter_var($host, FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME)) return;
        $seen = (array) get_option('redaksi_id_unlisted', []);
        if (isset($seen[$host]) && time() - (int) $seen[$host] < HOUR_IN_SECONDS) return;
        $seen[$host] = time();
        arsort($seen);
        update_option('redaksi_id_unlisted', array_slice($seen, 0, 10, true), false);
    }
    /**
     * Requests refused in the last 24 hours because the AI plugin streams or declares functions.
     * Refused streaming from before the button turned streaming off is solved and no longer counts.
     * With $tools_only, refused streaming is left out altogether.
     */
    public static function blocked_recent(bool $tools_only = false): int {
        global $wpdb;
        $table = $wpdb->prefix.'redaksi_id_log';
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- the count changes with every logged request; a cached value would hide new refusals.
        return (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM %i WHERE event = 'input_guard' AND waktu > %s
            AND (reason = 'tools' OR (%d = 0 AND reason = 'stream' AND id > COALESCE((SELECT MAX(id) FROM %i WHERE event = 'stream_off'), 0)))",
            $table, gmdate('Y-m-d H:i:s', time() - DAY_IN_SECONDS), (int) $tools_only, $table));
    }
    /**
     * Whether Redaction has hidden something in a request since the oldest log row. Until then nothing shows that a
     * chatbot is covered: requests without personal data can also come from other features of the AI plugin.
     */
    public static function seen(): bool {
        global $wpdb;
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- the plugin's own log, shown as it is now.
        return (bool) $wpdb->get_var($wpdb->prepare("SELECT id FROM %i WHERE event = 'request' AND mode = 'redaksi' AND counts NOT IN ('{}', '[]', '') LIMIT 1", $wpdb->prefix.'redaksi_id_log'));
    }
    /** AI Engine's streaming setting, or null when AI Engine is not active. AI Engine starts with it on. */
    public static function ai_engine_streaming(): ?bool {
        $core = $GLOBALS['mwai_core'] ?? null;
        if (!is_object($core) || !is_callable([$core, 'get_option'])) return null;
        return (bool) $core->get_option('ai_streaming', true);
    }
    /** Turn streaming off through AI Engine's own settings API; returns whether AI Engine now reports it off. */
    public static function stop_ai_engine_streaming(): bool {
        if (self::ai_engine_streaming()) {
            $core = $GLOBALS['mwai_core'];
            // patch_options() saves one key on top of what is stored; older versions only have update_option().
            if (is_callable([$core, 'patch_options'])) $core->patch_options(['ai_streaming' => false]);
            elseif (is_callable([$core, 'update_option'])) $core->update_option('ai_streaming', false);
        }
        return self::ai_engine_streaming() === false;
    }
    /**
     * AI Puffer's chatbot opens its own cURL connection (checked with 2.5.39), so its messages never reach this
     * plugin. Its requests that use the WordPress HTTP API are still filtered.
     */
    public static function direct_chatbot(): bool {
        return shortcode_exists('aipkit_chatbot') && function_exists('curl_init');
    }
    /** Totals for the status line: messages checked, items hidden in them, and messages or replies held back for any reason. */
    public static function activity(): array {
        global $wpdb;
        $days = min(30, self::log_days());
        $total = ['requests' => 0, 'hidden' => 0, 'held' => 0, 'days' => $days];
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- the plugin's own log, shown as it is now.
        $rows = $wpdb->get_results($wpdb->prepare("SELECT event, counts, COUNT(*) AS n FROM %i WHERE mode = 'redaksi' AND event IN ('request','input_guard','output_guard','filter_error','transport') AND waktu > %s GROUP BY event, counts",
            $wpdb->prefix.'redaksi_id_log', gmdate('Y-m-d H:i:s', time() - $days * DAY_IN_SECONDS)));
        foreach ((array) $rows as $row) {
            if ($row->event !== 'request') {
                $total['held'] += (int) $row->n;
                continue;
            }
            $total['requests'] += (int) $row->n;
            $total['hidden'] += (int) $row->n * array_sum(array_filter((array) json_decode((string) $row->counts, true), 'is_int'));
        }
        return $total;
    }
    /** Unlisted hosts seen in the last 30 days that are still not registered. host => timestamp */
    public static function unlisted_hosts(array $settings): array {
        $seen = array_diff_key((array) get_option('redaksi_id_unlisted', []), array_flip(array_merge(self::HOSTS, $settings['hosts'])));
        return array_filter($seen, static fn($t) => time() - (int) $t < 30 * DAY_IN_SECONDS);
    }
    private static function reason(\Throwable $error): string {
        $m = $error->getMessage();
        if ($error instanceof \DomainException) {
            if ($m === 'action') return 'tools';
            return in_array($m, ['stream','tools','secret','policy','active'], true) ? $m : 'error';
        }
        if ($error instanceof \JsonException || in_array($m, ['format','unicode','unsupported'], true)) return 'format';
        return in_array($m, ['size','depth','limit'], true) ? 'size' : 'error';
    }
    /**
     * Run the outgoing-message checks on one message, for the admin self-test.
     * Mirrors the Redaction path (Guard hold, then token replacement) without sending or logging anything.
     * Returns ['output' => masked text, 'counts' => type => count, 'held' => reason word or ''].
     */
    /**
     * Clean the site owner's extra labels (literal words) or JSON field names. At most 20 of each.
     * Labels: 2 to 40 letters, digits, spaces, dots, slashes, underscores or hyphens, starting with a letter or digit.
     */
    public static function rules(array $lines, bool $fields): array {
        $out = [];
        foreach ($lines as $line) {
            $line = trim(preg_replace('/\s+/u', ' ', (string) $line));
            if ($fields) {
                $line = Filter::key($line);
                if (!preg_match('/^[a-z0-9]{2,40}$/D', $line) || in_array($line, self::PROTOCOL_FIELDS, true)) continue;
            } elseif (!preg_match('~^[\p{L}\p{N}][\p{L}\p{N} ._/-]{1,39}$~uD', $line)) {
                continue;
            }
            // mbstring is optional on WordPress hosts.
            $key = function_exists('mb_strtolower') ? mb_strtolower($line, 'UTF-8') : strtolower($line);
            if (!isset($out[$key])) $out[$key] = $line;
            if (count($out) === 20) break;
        }
        return array_values($out);
    }
    /**
     * Take the settings-save lock: an INSERT IGNORE, so only one request can create the row.
     * A lock older than 30 seconds (left by a request that ended early) is taken over with a
     * conditional UPDATE on its old value. Returns this request's token, or null if another save holds it.
     */
    public static function lock(): ?string {
        global $wpdb;
        $token = bin2hex(random_bytes(8)) . ':' . time();
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- add_option() overwrites on a duplicate key, so it cannot act as a lock.
        $inserted = $wpdb->query($wpdb->prepare("INSERT IGNORE INTO %i (option_name, option_value, autoload) VALUES ('redaksi_id_save_lock', %s, 'off')", $wpdb->options, $token));
        wp_cache_delete('redaksi_id_save_lock', 'options');
        wp_cache_delete('notoptions', 'options');
        if ($inserted === 1) return $token;
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- reads the lock row itself, never a cached copy.
        $current = $wpdb->get_var($wpdb->prepare("SELECT option_value FROM %i WHERE option_name = 'redaksi_id_save_lock'", $wpdb->options));
        if (!is_string($current) || (int) substr((string) strrchr($current, ':'), 1) > time() - 30) return null;
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- compare-and-set on the expired value.
        $taken = $wpdb->update($wpdb->options, ['option_value' => $token], ['option_name' => 'redaksi_id_save_lock', 'option_value' => $current]);
        wp_cache_delete('redaksi_id_save_lock', 'options');
        return $taken === 1 ? $token : null;
    }
    /** Whether the options table and the log table both use InnoDB, so a save can commit them together. */
    public static function transactional(): bool {
        global $wpdb;
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- table engines change only by hand; read them when a rule change is saved.
        $engines = $wpdb->get_col($wpdb->prepare('SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (%s, %s)', $wpdb->options, $wpdb->prefix . 'redaksi_id_log'));
        return count($engines) === 2 && count(array_filter($engines, static fn($e) => strtolower((string) $e) === 'innodb')) === 2;
    }
    /** Release the lock only if this token still holds it; safe to call more than once. */
    public static function unlock(string $token): void {
        global $wpdb;
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- deletes the row only while it holds this token.
        $wpdb->delete($wpdb->options, ['option_name' => 'redaksi_id_save_lock', 'option_value' => $token]);
        wp_cache_delete('redaksi_id_save_lock', 'options');
    }
    /** Fingerprint of the stored settings, sent with the form so a stale form cannot overwrite newer settings. */
    public static function settings_rev(): string {
        return md5((string) wp_json_encode(get_option('redaksi_id_settings', [])));
    }
    public static function custom(array $settings): array {
        return ['labels' => $settings['custom_labels'], 'fields' => $settings['custom_fields']];
    }
    public static function inspect(string $message, bool $names): array {
        $held = '';
        try {
            // Checked as the content of one chat message, as the outgoing path sees it, so text
            // such as "[Halo]" is not mistaken for a request body.
            $body = wp_json_encode(['messages' => [['role' => 'user', 'content' => $message]]]);
            if ($body === false) throw new \RuntimeException('format');
            Guard::input($body);
        } catch (\Throwable $error) {
            $held = self::reason($error);
        }
        $output = $message;
        $counts = [];
        try {
            $filter = new Filter(false, $names, self::custom(self::settings()));
            $output = $filter->redact($message);
            $counts = $filter->counts();
        } catch (\Throwable $error) {
            if ($held === '') $held = self::reason($error);
        }
        return ['output' => $output, 'counts' => $counts, 'held' => $held];
    }
    /**
     * Developer API behind redaksi_id_redact(), the redaksi_id_redact filter and the REST route.
     * Fails closed: when the message would be held (for example an OTP), 'text' is null.
     */
    public static function api(string $text, array $args = []): array {
        $names = array_key_exists('names', $args) ? (bool) $args['names'] : self::settings()['names'];
        $result = self::inspect($text, $names);
        return ['text' => $result['held'] === '' ? $result['output'] : null, 'counts' => $result['counts'], 'held' => $result['held']];
    }
    /** Live preview for visitors: only in Redaction mode, where the preview matches what is sent. */
    public static function enqueue(): void {
        $s = self::settings();
        if (!$s['preview'] || $s['mode'] !== 'redaksi') return;
        $url = plugin_dir_url(__FILE__) . 'assets/';
        wp_enqueue_script('redaksi-id-engine', $url . 'engine.js', [], self::VERSION, ['in_footer' => true]);
        wp_enqueue_script('redaksi-id-preview', $url . 'preview.js', ['redaksi-id-engine'], self::VERSION, ['in_footer' => true]);
        wp_enqueue_style('redaksi-id-preview', $url . 'preview.css', [], self::VERSION);
        wp_add_inline_script('redaksi-id-preview', 'window.redaksiIdPreview = ' . wp_json_encode([
            'selector' => $s['preview_selector'],
            'names' => $s['names'],
            'labels' => $s['custom_labels'],
            'one' => __('1 personal detail found. Hidden version:', 'redaksi-id'),
            /* translators: %d: number of items, more than one */
            'other' => __('%d personal details found. Hidden version:', 'redaksi-id'),
            // The browser cannot see where this chat sends the message or the current mode, so it promises nothing.
            'note' => __('This is only a preview and cannot confirm how this chat sends your message. Leave out what you do not need to share.', 'redaksi-id'),
        ]) . ';', 'before');
    }
    public static function rest_routes(): void {
        register_rest_route('redaksi-id/v1', '/redact', [
            'methods' => 'POST',
            // Signed-in users only, so the site cannot be used as a public redaction service.
            'permission_callback' => static fn() => current_user_can((string) apply_filters('redaksi_id_rest_capability', 'edit_posts')),
            'args' => [
                'text' => ['type' => 'string', 'required' => true, 'maxLength' => 65536],
                'names' => ['type' => 'boolean', 'required' => false],
            ],
            'callback' => static function (\WP_REST_Request $request) {
                $args = $request->has_param('names') ? ['names' => (bool) $request->get_param('names')] : [];
                return rest_ensure_response(self::api((string) $request->get_param('text'), $args));
            },
        ]);
    }
    /** What the visitor sees. Never includes the detected value. */
    public static function message(string $reason): string {
        switch ($reason) {
            case 'secret': return __('Your message contains a code or access secret such as an OTP, PIN, CVV or password. Remove it and send again.', 'redaksi-id');
            case 'policy': return __('Your message contains an instruction that is not allowed. Change it and send again.', 'redaksi-id');
            case 'stream': case 'tools': case 'transport':
                return __('This chatbot is not set up for privacy filtering, so your message was not sent. Contact the site owner.', 'redaksi-id');
            case 'size': return __('Your message is too long to check. Shorten it and send again.', 'redaksi-id');
            default: return __('Filtering failed. Your request was not sent.', 'redaksi-id');
        }
    }
    public static function settings(): array {
        $raw = (array) get_option('redaksi_id_settings', []);
        // A save by an older version drops the rule keys; the copy kept on each save restores them.
        if (!array_key_exists('custom_labels', $raw) && !array_key_exists('custom_fields', $raw)) {
            $kept = get_option('redaksi_id_rules');
            if (is_array($kept)) $raw += ['custom_labels' => (array) ($kept['labels'] ?? []), 'custom_fields' => (array) ($kept['fields'] ?? [])];
        }
        return self::settings_from($raw);
    }
    /** Normalize stored settings; every value is re-checked, whatever the option holds. */
    public static function settings_from(array $raw): array {
        $s = $raw + ['mode'=>'redaksi','hosts'=>[],'notice'=>self::notice(),'names'=>true,'custom_labels'=>[],'custom_fields'=>[],'preview'=>false,'preview_selector'=>''];
        if ($s['mode'] !== 'monitor') $s['mode'] = 'redaksi';
        if (!is_string($s['notice']) || trim($s['notice']) === '') $s['notice'] = self::notice();
        if (!is_array($s['hosts'])) $s['hosts'] = [];
        $s['restore_contact'] = ($s['restore_contact']??false) === true;
        // Installations from before 0.3.0 have no key and get the name pass.
        $s['names'] = $s['names'] !== false;
        // Stored values are re-checked, so an edited option cannot inject a pattern.
        $s['custom_labels'] = self::rules((array) $s['custom_labels'], false);
        $s['custom_fields'] = self::rules((array) $s['custom_fields'], true);
        $s['preview'] = $s['preview'] === true;
        $selector = substr(trim(sanitize_text_field((string) $s['preview_selector'])), 0, 300);
        $s['preview_selector'] = $selector === '' ? self::PREVIEW_SELECTOR : $selector;
        // Legacy Monitor installations need explicit reconfirmation after the safety upgrade.
        if ($s['mode']==='monitor' && ($s['confirm_monitor']??false)!==true) $s['mode']='redaksi';
        return $s;
    }
    public static function notice(): string {
        return __('Your question is processed by an AI service that may be outside Indonesia. Avoid entering personal data such as a national ID, phone number or card number.', 'redaksi-id');
    }
    /** Write one audit row; returns whether it was stored. */
    public static function log(string $host, string $mode, string $event, array $counts = [], string $reason = ''): bool {
        global $wpdb;
        // Constrain all fields at the database boundary, including external calls.
        if (!in_array($event, ['mode','request','filter_error','response_error','transport','input_guard','output_guard','contact_policy','name_policy','custom_rules','stream_off'], true)
            || !in_array($mode, ['monitor','redaksi'], true)) return false;
        if ($host !== '' && (!filter_var($host,FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME)
            || !in_array($host, array_merge(self::HOSTS,self::settings()['hosts']), true))) return false;
        $counts = array_filter(array_intersect_key($counts,array_flip(Policy::TYPES)),
            static fn($v) => is_int($v) && $v > 0);
        $row = ['waktu'=>current_time('mysql',true),'host'=>$host,'mode'=>$mode,
            'event'=>$event,'counts'=>wp_json_encode($counts),
            'reason'=>in_array($reason, self::REASONS, true) ? $reason : ''];
        $table = $wpdb->prefix . 'redaksi_id_log';
        $saved = $wpdb->insert($table, $row); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- audit row in the plugin's own log table.
        // Table from 0.2.0 whose upgrade has not succeeded yet: keep the event, drop only the reason.
        if (!$saved && get_option('redaksi_id_db') !== self::DB_VERSION) {
            unset($row['reason']);
            $saved = $wpdb->insert($table, $row); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- audit row in the plugin's own log table.
        }
        if (!$saved) update_option('redaksi_id_log_failed',1,false);
        elseif (get_option('redaksi_id_log_failed')) delete_option('redaksi_id_log_failed');
        return (bool) $saved;
    }
    public static function request(array $args, string $url): array {
        $host = strtolower(rtrim((string)wp_parse_url($url, PHP_URL_HOST),'.'));
        $settings = self::settings();
        if (!in_array($host, array_merge(self::HOSTS, $settings['hosts']), true)) {
            self::unlisted($host, $url);
            return $args;
        }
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
            return ['_redaksi_stop'=>'transport','body'=>'','headers'=>[]] + $args;
        }
        $original = $args;
        try {
            $protect=$mode==='redaksi';
            $recover=$protect && $settings['restore_contact'];
            $filter = new Filter($recover, $settings['names'], self::custom($settings));
            $body = $args['body'] ?? null;
            if ($encoded) throw new \RuntimeException('format');
            if (is_string($body) && strlen($body)>1048576) throw new \RuntimeException('size');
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
            // A request without a body, such as fetching the list of models, carries no message to report.
            if ($body!==null && $body!=='' && $body!==[]) self::log($host,$mode,'request',$filter->counts());
        } catch (\Throwable $error) {
            unset(self::$maps[$args['_redaksi_id'] ?? ''], $args['_redaksi_id']);
            $reason = self::reason($error);
            self::log($host,$mode,$error instanceof \DomainException?'input_guard':'filter_error',[],$reason);
            if ($mode === 'monitor') return $original;
            // Fail closed. Clear the outgoing body even before the preflight filter.
            $args['body'] = '';
            $args['headers'] = [];
            $args['_redaksi_stop'] = $reason;
        }
        return $args;
    }
    public static function before($pre, array $args) {
        $stop = $args['_redaksi_stop'] ?? '';
        if (!empty($stop)) return new \WP_Error('redaksi_id', self::message(is_string($stop) ? $stop : 'error'));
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
            self::log($host,'redaksi','output_guard',[],self::reason($error));
            return new \WP_Error('redaksi_output',__('Response blocked by the privacy policy.', 'redaksi-id'));
        }
        return $response;
    }
    public static function cleanup($result, $context, $class, $args): void {
        if (is_wp_error($result)) unset(self::$maps[$args['_redaksi_id'] ?? '']);
    }
}

register_activation_hook(__FILE__, [Plugin::class,'install']);
register_deactivation_hook(__FILE__, [Plugin::class,'deactivate']);
add_action('init', [Plugin::class,'upgrade']);
add_action('redaksi_id_prune', [Plugin::class,'prune']);
add_action('rest_api_init', [Plugin::class,'rest_routes']);
add_action('wp_enqueue_scripts', [Plugin::class,'enqueue']);
add_filter('redaksi_id_redact', static fn($text) => is_string($text) ? (Plugin::api($text)['text'] ?? '') : $text);
add_action('init', static function () {
    add_shortcode('redaksi_id_notice',static function () {
        return '<aside class="redaksi-id-notice">' . nl2br(esc_html(Plugin::settings()['notice'])) . '</aside>';
    });
});
add_filter('http_request_args',[Plugin::class,'request'],PHP_INT_MAX,2);
add_filter('pre_http_request',[Plugin::class,'before'],PHP_INT_MAX,2);
add_filter('http_response',[Plugin::class,'response'],1,2);
add_action('http_api_debug',[Plugin::class,'cleanup'],10,4);
if (is_admin()) require_once __DIR__ . '/admin.php';
