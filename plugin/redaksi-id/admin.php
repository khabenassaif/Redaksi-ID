<?php
namespace RedaksiID;
defined('ABSPATH') || exit;

// Open warnings show as a count on the plugin's own menu item, not as notices on other screens (directory guideline 11).
add_action('admin_menu',static function () {
    $count = 0;
    if (current_user_can('manage_options')) {
        $settings = Plugin::settings();
        $streaming = $settings['mode'] === 'redaksi' && Plugin::ai_engine_streaming();
        $count = ($streaming || Plugin::blocked_recent() ? 1 : 0) + count(Plugin::unlisted_hosts($settings)) + (Plugin::direct_chatbot() ? 1 : 0);
    }
    $title = 'Redaksi-ID' . ($count ? sprintf(' <span class="awaiting-mod count-%1$d"><span class="pending-count">%2$s</span></span>', $count, esc_html(number_format_i18n($count))) : '');
    add_options_page('Redaksi-ID',$title,'manage_options','redaksi-id',__NAMESPACE__ . '\dashboard');
});

add_action('admin_post_redaksi_id_save', static function () {
    if (!current_user_can('manage_options')) wp_die(esc_html__('Access denied.', 'redaksi-id'));
    check_admin_referer('redaksi_id_save');
    foreach (['mode','notice','hosts','custom_labels','custom_fields','settings_rev'] as $key) {
        if (isset($_POST[$key]) && !is_string($_POST[$key])) wp_die(esc_html__('Access denied.', 'redaksi-id'));
    }
    // The page has a switch of its own for the mode; only forms from an older version still send it.
    $mode = isset($_POST['mode']) ? sanitize_key(wp_unslash($_POST['mode'])) : null;
    $notice = sanitize_textarea_field(wp_unslash($_POST['notice'] ?? ''));
    $raw = sanitize_textarea_field(wp_unslash($_POST['hosts'] ?? ''));
    $hosts = [];
    foreach (preg_split('/\s+/', strtolower(trim($raw)), -1, PREG_SPLIT_NO_EMPTY) as $host) {
        if (!filter_var($host,FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME) || !preg_match('/\.[a-z]{2,63}$/D',$host)) {
            wp_die(esc_html__('Use one hostname per line without a protocol, port or path.', 'redaksi-id'));
        }
        if (!in_array($host, Plugin::HOSTS, true)) $hosts[] = $host;
    }
    $hosts = array_values(array_unique($hosts));
    if ($mode !== null && !in_array($mode,['redaksi','monitor'],true)) wp_die(esc_html__('Choose what should happen to personal data.', 'redaksi-id'));
    // The standard text is stored empty, so visitors keep getting it in their site's language. An emptied field means the same.
    if (trim($notice) === trim(Plugin::notice())) $notice = '';
    $restore_contact=$mode!=='monitor' && isset($_POST['restore_contact']) && sanitize_key(wp_unslash($_POST['restore_contact']))==='1';
    $names=isset($_POST['names']) && sanitize_key(wp_unslash($_POST['names']))==='1';
    $preview=isset($_POST['preview']) && sanitize_key(wp_unslash($_POST['preview']))==='1';
    $preview_selector=sanitize_text_field(wp_unslash($_POST['preview_selector'] ?? ''));
    // Rule fields are optional: a form without them (from an older version) keeps the stored rules.
    $discarded = 0;
    $read_rules = static function (?string $text, bool $fields) use (&$discarded): ?array {
        if ($text === null) return null;
        $lines = array_filter(array_map('trim', explode("\n", $text)), 'strlen');
        $kept = Plugin::rules($lines, $fields);
        $discarded += max(0, count($lines) - count($kept));
        return $kept;
    };
    $labels_in = $read_rules(isset($_POST['custom_labels']) ? sanitize_textarea_field(wp_unslash($_POST['custom_labels'])) : null, false);
    $fields_in = $read_rules(isset($_POST['custom_fields']) ? sanitize_textarea_field(wp_unslash($_POST['custom_fields'])) : null, true);
    // Every form this version renders carries settings_rev; one that sends rules without it is not trusted with them.
    if (($labels_in !== null || $fields_in !== null) && !isset($_POST['settings_rev'])) wp_die(esc_html(stale_message()));

    store_settings(static function (array $old) use ($mode, $hosts, $notice, $restore_contact, $names, $labels_in, $fields_in, $preview, $preview_selector): array {
        $mode ??= $old['mode'];
        $confirm_monitor = $mode === 'monitor';
        $custom_labels = $labels_in ?? $old['custom_labels'];
        $custom_fields = $fields_in ?? $old['custom_fields'];
        return compact('mode','hosts','notice','restore_contact','confirm_monitor','names','custom_labels','custom_fields','preview','preview_selector');
    }, isset($_POST['settings_rev']) ? sanitize_key(wp_unslash($_POST['settings_rev'])) : null, ['discarded' => $discarded]);
});

/** The main switch: changes the mode at once and nothing else. Turning off from a page opened before another save is refused; turning on is always safe. */
add_action('admin_post_redaksi_id_switch', static function () {
    if (!current_user_can('manage_options')) wp_die(esc_html__('Access denied.', 'redaksi-id'));
    check_admin_referer('redaksi_id_switch');
    $on = isset($_POST['on']) && is_string($_POST['on']) ? sanitize_key(wp_unslash($_POST['on'])) : '';
    if (!in_array($on, ['0', '1'], true)) wp_die(esc_html__('Choose what should happen to personal data.', 'redaksi-id'));
    $rev = isset($_POST['settings_rev']) && is_string($_POST['settings_rev']) ? sanitize_key(wp_unslash($_POST['settings_rev'])) : '';
    store_settings(static function (array $old) use ($on): array {
        // The standard notice and chat field stay stored as empty, so they keep following the language and the version.
        if ($old['notice'] === Plugin::notice()) $old['notice'] = '';
        if ($old['preview_selector'] === Plugin::PREVIEW_SELECTOR) $old['preview_selector'] = '';
        return ['mode' => $on === '1' ? 'redaksi' : 'monitor', 'confirm_monitor' => $on === '0'] + $old;
    }, $on === '0' ? $rev : null);
});

/** Turn off streaming in AI Engine. Only on this click, and only for someone who may change AI Engine's settings. */
add_action('admin_post_redaksi_id_stream_off', static function () {
    $core = $GLOBALS['mwai_core'] ?? null;
    if (!current_user_can('manage_options') || (is_object($core) && is_callable([$core, 'can_access_settings']) && !$core->can_access_settings())) wp_die(esc_html__('Access denied.', 'redaksi-id'));
    check_admin_referer('redaksi_id_stream_off');
    $was = Plugin::ai_engine_streaming();
    $off = Plugin::stop_ai_engine_streaming();
    if ($was && $off) Plugin::log('', Plugin::settings()['mode'], 'stream_off');
    wp_safe_redirect(add_query_arg($off ? 'saved' : 'error', $off ? 1 : 'stream', admin_url('options-general.php?page=redaksi-id')));
    exit;
});

/**
 * Store new settings and go back to the settings page. $build receives the settings stored now, read under the lock,
 * and returns the new ones. $rev is the fingerprint of the settings the form was opened with, if it sent one.
 */
function store_settings(callable $build, ?string $rev = null, array $args = []): void {
    $page = admin_url('options-general.php?page=redaksi-id');
    // One save at a time. The check against settings_rev and the writes happen under the lock.
    $lock = Plugin::lock();
    if ($lock === null) wp_die(esc_html__('Another save of these settings is in progress. Wait a moment, reload the page and try again.', 'redaksi-id'));
    register_shutdown_function([Plugin::class, 'unlock'], $lock);
    $done = static function (string $to) use ($lock): void {
        Plugin::unlock($lock);
        wp_safe_redirect($to);
        exit;
    };
    // Read what is stored now, not what this request cached before it held the lock.
    wp_cache_delete('alloptions', 'options');
    wp_cache_delete('redaksi_id_settings', 'options');
    wp_cache_delete('redaksi_id_rules', 'options');
    if ($rev !== null && !hash_equals(Plugin::settings_rev(), $rev)) {
        Plugin::unlock($lock);
        wp_die(esc_html(stale_message()));
    }
    $old = Plugin::settings();
    $intended = $build($old);
    ['mode' => $mode, 'hosts' => $hosts, 'names' => $names, 'restore_contact' => $restore_contact, 'custom_labels' => $custom_labels, 'custom_fields' => $custom_fields] = $intended;
    $copy = ['labels' => $custom_labels, 'fields' => $custom_fields];
    $rules_changed = $old['custom_labels'] !== $custom_labels || $old['custom_fields'] !== $custom_fields;
    $old_raw = get_option('redaksi_id_settings', null);
    $old_copy = get_option('redaksi_id_rules', null);
    // A rule change and its log row must commit together, which only transactional tables can do.
    if ($rules_changed && !Plugin::transactional()) $done(add_query_arg('error', 'engine', $page));

    // The settings, the copy of the rules kept for older versions and the audit row of a rule change are
    // committed in one database transaction: other requests keep reading the previous settings until the
    // commit, and a failure rolls all three back. Rule changes are refused above unless the tables are
    // transactional. Under the transaction the lock row is read FOR UPDATE, so a save whose expired lock
    // was taken over by another request writes nothing.
    // The option rows are written with $wpdb, not update_option(): update_option() puts the new value in the
    // object cache at once, and a persistent cache would hand it to other requests before COMMIT.
    // The cache is cleared only after COMMIT; until then every request reads the previous settings.
    global $wpdb;
    $row = static function (string $name) use ($wpdb) {
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- reads the row inside the transaction, never the cache.
        $value = $wpdb->get_var($wpdb->prepare('SELECT option_value FROM %i WHERE option_name = %s', $wpdb->options, $name));
        return $value === null ? null : maybe_unserialize($value);
    };
    $write = static function (string $name, $value, string $autoload) use ($wpdb, $row): bool {
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- see above: the cache is cleared after COMMIT.
        $exists = $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM %i WHERE option_name = %s', $wpdb->options, $name)) > 0;
        $ok = $exists
            ? $wpdb->update($wpdb->options, ['option_value' => maybe_serialize($value)], ['option_name' => $name]) !== false // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- see above.
            : $wpdb->insert($wpdb->options, ['option_name' => $name, 'option_value' => maybe_serialize($value), 'autoload' => $autoload]) !== false; // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- see above.
        return $ok && $row($name) === $value;
    };
    $flush = static function (): void {
        foreach (['alloptions', 'notoptions', 'redaksi_id_settings', 'redaksi_id_rules'] as $key) wp_cache_delete($key, 'options');
    };
    // Without a transaction the three writes could land separately, so the save stops before writing anything.
    if ($wpdb->query('START TRANSACTION') === false) $done(add_query_arg('error', 'save', $page)); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- groups the settings, rule copy and audit writes.
    // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- locks the lock row for this transaction.
    $owned = $wpdb->get_var($wpdb->prepare("SELECT option_value FROM %i WHERE option_name = 'redaksi_id_save_lock' FOR UPDATE", $wpdb->options)) === $lock;
    if (!$owned) {
        // Another save took over the lock and may already have committed: write nothing and undo nothing.
        $wpdb->query('ROLLBACK'); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- see START TRANSACTION.
        $done(add_query_arg('error', 'save', $page));
    }
    $changed = $old_raw !== $intended;
    // The rule copy is written only when it differs and the tables are transactional (a rule change was
    // refused above otherwise). On other engines a save is then always one row write, which is atomic,
    // so a non-transactional options table never shows half a save; the copy is recreated on a later load.
    $write_copy = $old_copy !== $copy && Plugin::transactional();
    $saved = $write('redaksi_id_settings', $intended, 'on') && (!$write_copy || $write('redaksi_id_rules', $copy, 'on'));
    if ($saved && $rules_changed) $saved = Plugin::log('', $mode, 'custom_rules');
    $saved = $saved && $wpdb->query('COMMIT') !== false; // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- see START TRANSACTION.
    if (!$saved) {
        $wpdb->query('ROLLBACK'); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- see START TRANSACTION.
        $flush();
        // No writes are replayed by hand: that could undo a newer save. Report what is stored now.
        $restored = $row('redaksi_id_settings') === $old_raw && $row('redaksi_id_rules') === $old_copy;
        $done(add_query_arg('error', $restored ? 'save' : 'partial', $page));
    }
    $flush();
    $seen = (array) get_option('redaksi_id_unlisted', []);
    if (array_intersect_key($seen, array_flip($hosts))) update_option('redaksi_id_unlisted', array_diff_key($seen, array_flip($hosts)), false);
    if ($changed && $old['restore_contact']!==$restore_contact) Plugin::log('',$mode,'contact_policy');
    if ($changed && $old['names']!==$names) Plugin::log('',$mode,'name_policy');
    if ($changed && $old['mode'] !== $mode) Plugin::log('',$mode,'mode');
    $done(add_query_arg(array_filter(['saved' => 1] + $args), $page));
}
function stale_message(): string {
    return __('These settings were changed in another session after you opened this page. Reload the page and make your change again.', 'redaksi-id');
}

/** Settings link in the plugin list, so the page is one click away after activation. */
add_filter('plugin_action_links_' . plugin_basename(__DIR__ . '/redaksi-id.php'), static function (array $links): array {
    if (current_user_can('manage_options')) array_unshift($links, '<a href="' . esc_url(admin_url('options-general.php?page=redaksi-id')) . '">' . esc_html__('Settings', 'redaksi-id') . '</a>');
    return $links;
});
add_action('admin_enqueue_scripts', static function (string $screen): void {
    if ($screen !== 'settings_page_redaksi-id') return;
    wp_enqueue_style('redaksi-id-admin', plugin_dir_url(__FILE__) . 'assets/admin.css', ['dashicons'], Plugin::VERSION);
    wp_enqueue_script('redaksi-id-admin', plugin_dir_url(__FILE__) . 'assets/admin.js', [], Plugin::VERSION, ['in_footer' => true]);
});

/** Everyday names for the data types. The tokens themselves keep the short codes. */
function type_names(): array {
    return [
        'NAMA' => __('name', 'redaksi-id'), 'HP' => __('phone number', 'redaksi-id'), 'EMAIL' => __('email', 'redaksi-id'),
        'ALAMAT' => __('address', 'redaksi-id'), 'LAHIR' => __('date of birth', 'redaksi-id'), 'NIK' => __('national ID (NIK)', 'redaksi-id'),
        'KK' => __('family card (KK)', 'redaksi-id'), 'PASPOR' => __('passport', 'redaksi-id'), 'SIM' => __('driver license (SIM)', 'redaksi-id'),
        'PLAT' => __('vehicle plate', 'redaksi-id'), 'NPWP' => __('tax number (NPWP)', 'redaksi-id'), 'KARTU' => __('card number', 'redaksi-id'),
        'REKENING' => __('bank account', 'redaksi-id'), 'VA' => __('virtual account', 'redaksi-id'), 'NISN' => __('school ID (NISN)', 'redaksi-id'),
        'NIM' => __('student ID (NIM)', 'redaksi-id'), 'BPJS' => __('health insurance (BPJS)', 'redaksi-id'), 'RM' => __('medical record number', 'redaksi-id'),
        'DIAGNOSIS' => __('diagnosis', 'redaksi-id'), 'KUSTOM' => __('your own data', 'redaksi-id'),
    ];
}
/** "phone number, email × 2" from the counts of one log row or self-test. */
function type_list(array $counts): string {
    $names = type_names();
    $parts = [];
    // Always in the order of type_names(), so the same data reads the same everywhere.
    foreach (array_intersect_key(array_replace($names, $counts), $counts) as $type => $n) $parts[] = ($names[$type] ?? $type) . ((int) $n > 1 ? ' × ' . number_format_i18n((int) $n) : '');
    return implode(', ', $parts);
}
/** One log row as a sentence: [tone, what happened, detail]. */
function activity_text(object $row): array {
    $counts = array_filter((array) json_decode((string) $row->counts, true), 'is_int');
    $total = array_sum($counts);
    $reasons = [
        'secret' => __('It contained a code, PIN, password or API key.', 'redaksi-id'),
        'policy' => __('It contained a risky instruction.', 'redaksi-id'),
        'active' => __('It contained active content such as a script.', 'redaksi-id'),
        'stream' => __('The chatbot uses streaming. Turn it off in the chatbot settings.', 'redaksi-id'),
        'tools' => __('The chatbot uses function calls. Turn them off in the chatbot settings.', 'redaksi-id'),
        'format' => __('The format is not supported.', 'redaksi-id'),
        'size' => __('It was too large to check.', 'redaksi-id'),
        'error' => __('The check failed.', 'redaksi-id'),
    ];
    $reason = $reasons[$row->reason ?? ''] ?? '';
    switch ($row->event) {
        case 'request':
            if (!$total) return ['quiet', __('Message checked, no personal data recognized', 'redaksi-id'), ''];
            if ($row->mode === 'monitor') return ['warn', sprintf(
                /* translators: %s: number of items */
                _n('%s item found but not hidden', '%s items found but not hidden', $total, 'redaksi-id'), number_format_i18n($total)), type_list($counts)];
            return ['hidden', sprintf(
                /* translators: %s: number of items */
                _n('%s item hidden', '%s items hidden', $total, 'redaksi-id'), number_format_i18n($total)), type_list($counts)];
        case 'input_guard': return ['warn', __('Message held back', 'redaksi-id'), $reason];
        case 'output_guard': return ['warn', __('AI reply held back', 'redaksi-id'), $reason];
        case 'transport': return ['warn', __('Connection refused, not secure enough', 'redaksi-id'), $reason];
        case 'filter_error': return ['warn', __('Message could not be checked', 'redaksi-id'), $reason];
        case 'response_error': return ['warn', __('AI reply could not be checked', 'redaksi-id'), $reason];
    }
    $changes = ['mode' => $row->mode === 'monitor' ? __('Protection turned off', 'redaksi-id') : __('Protection turned on', 'redaksi-id'), 'contact_policy' => __('Setting changed: contact recovery', 'redaksi-id'),
        'name_policy' => __('Setting changed: names without a label', 'redaksi-id'), 'custom_rules' => __('Setting changed: data only your site uses', 'redaksi-id'),
        'stream_off' => __('Setting changed: AI Engine streaming turned off', 'redaksi-id')];
    return ['quiet', $changes[$row->event] ?? '—', ''];
}
/** Masked text with its tokens marked. Everything is escaped first; only the token shape becomes markup. */
function marked_tokens(string $text): string {
    return (string) preg_replace('/\[[A-Z]+_\d+\]/', '<mark class="rid-token">$0</mark>', esc_html($text));
}
/** A switch that saves on click. It is a plain form button, so it also works without JavaScript. */
function main_switch(bool $on): void { ?>
    <form class="rid-main-switch" method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
        <input type="hidden" name="action" value="redaksi_id_switch">
        <input type="hidden" name="on" value="<?php echo $on ? '0' : '1'; ?>">
        <input type="hidden" name="settings_rev" value="<?php echo esc_attr(Plugin::settings_rev()); ?>">
        <?php wp_nonce_field('redaksi_id_switch', '_wpnonce', false); ?>
        <button type="submit" class="rid-switch" role="switch" aria-checked="<?php echo $on ? 'true' : 'false'; ?>" aria-label="<?php esc_attr_e('Hide personal data', 'redaksi-id'); ?>"></button>
    </form>
<?php }
/** One line of the setup checklist. $tone is done, todo or warn; $control prints the control at the end of the line. */
function step(string $tone, string $title, string $text, ?callable $control = null): void {
    $icons = ['done' => 'dashicons-yes-alt', 'todo' => 'dashicons-marker', 'warn' => 'dashicons-warning'];
    $states = ['done' => __('Done:', 'redaksi-id'), 'todo' => __('To do:', 'redaksi-id'), 'warn' => __('Needs fixing:', 'redaksi-id')]; ?>
    <li class="rid-step rid-step-<?php echo esc_attr($tone); ?>">
        <span class="dashicons <?php echo esc_attr($icons[$tone]); ?>" aria-hidden="true"></span>
        <div><strong><span class="screen-reader-text"><?php echo esc_html($states[$tone]); ?></span> <?php echo esc_html($title); ?></strong>
        <p><?php echo esc_html($text); ?></p></div>
        <?php if ($control) $control(); ?>
    </li>
<?php }

function dashboard(): void {
    global $wpdb;
    if (!current_user_can('manage_options')) return;
    $settings = Plugin::settings();
    $protects = $settings['mode'] === 'redaksi';
    $scan_text = 'Halo, saya Budi Santoso, HP 0812-3456-7890, email budi@contoh.test. Mobil saya B 1234 XYZ.';
    $scanned = false;
    if (isset($_POST['redaksi_id_scan'])) {
        check_admin_referer('redaksi_id_scan');
        // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- checked as typed, like an outgoing message: sanitizing would strip markup the check must see. Kept in memory only and escaped on output.
        $typed = is_string($_POST['redaksi_id_scan_text'] ?? null) ? wp_unslash($_POST['redaksi_id_scan_text']) : '';
        if (trim($typed) !== '') [$scan_text, $scanned] = [$typed, true];
    }
    // The example is checked on every visit, so the page shows what the plugin does before anything is clicked.
    $scan = Plugin::inspect($scan_text, $settings['names']);
    // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only pagination of the log table.
    $page = max(1,absint(wp_unslash($_GET['logpage'] ?? 1)));
    $per_page = 5;
    // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- reads the plugin's own log table.
    $rows = $wpdb->get_results($wpdb->prepare("SELECT * FROM %i ORDER BY id DESC LIMIT %d OFFSET %d",$wpdb->prefix.'redaksi_id_log',$per_page+1,($page-1)*$per_page));
    $activity = Plugin::activity();
    $blocked = Plugin::blocked_recent();
    $unlisted = Plugin::unlisted_hosts($settings);
    $services = ['api.openai.com' => 'OpenAI', 'api.anthropic.com' => 'Anthropic', 'generativelanguage.googleapis.com' => 'Google Gemini'];
    $streaming = Plugin::ai_engine_streaming();
    $direct = Plugin::direct_chatbot();
    // "On" is only said once something has been hidden in a message. A missing row proves nothing by itself: the chatbot may
    // bypass WordPress, use an unregistered service, or the log may have failed, so the text says "may".
    $seen = Plugin::seen();
    // With AI Puffer as the only known chatbot a test message would never arrive, so it is not asked for.
    $left = $protects && ($seen || !$direct || $streaming !== null) ? ($streaming ? 1 : 0) + ($seen ? 0 : 1) : 0;
    $state = !$protects ? 'off' : ($left ? 'setup' : ($blocked || $unlisted || $direct || !$seen ? 'attention' : 'on'));
    $own = count($settings['custom_labels']) + count($settings['custom_fields']);
    ?>
    <div class="wrap rid">
    <h1>Redaksi-ID <small><?php echo esc_html(Plugin::VERSION); ?></small></h1>
    <?php // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display flag set by our own redirect after a nonce-checked save.
    if (isset($_GET['saved'])): ?><div class="notice notice-success"><p><?php esc_html_e('Settings saved.','redaksi-id'); ?></p></div><?php endif; ?>
    <?php // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display flag set by our own redirect after a nonce-checked save.
    if (isset($_GET['saved'], $_GET['discarded']) && absint(wp_unslash($_GET['discarded'])) > 0): $discarded = absint(wp_unslash($_GET['discarded'])); ?><div class="notice notice-warning"><p><?php echo esc_html(sprintf(
        /* translators: %d: number of lines */
        _n('%d line was not a valid rule and was discarded.', '%d lines were not valid rules and were discarded.', $discarded, 'redaksi-id'), $discarded)); ?></p></div><?php endif; ?>
    <?php // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display flag set by our own redirect after a nonce-checked save.
    if (isset($_GET['error']) && sanitize_key(wp_unslash($_GET['error'])) === 'save'): ?><div class="notice notice-error"><p><?php esc_html_e('The settings were not saved. The previous settings, including custom rules, are still in effect. Try again.','redaksi-id'); ?></p></div><?php endif; ?>
    <?php // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display flag set by our own redirect after a nonce-checked save.
    if (isset($_GET['error']) && sanitize_key(wp_unslash($_GET['error'])) === 'engine'): ?><div class="notice notice-error"><p><?php esc_html_e('Custom rules were not changed and nothing was saved. Custom rules can only be changed when the WordPress options table and the Redaksi-ID log table use InnoDB, because a rule change and its log row are saved together. Save other settings without changing the rules, or ask your host to convert these tables to InnoDB.','redaksi-id'); ?></p></div><?php endif; ?>
    <?php // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display flag set by our own redirect after a nonce-checked save.
    if (isset($_GET['error']) && sanitize_key(wp_unslash($_GET['error'])) === 'stream'): ?><div class="notice notice-error"><p><?php esc_html_e('Streaming could not be turned off from here. Turn it off in the settings of AI Engine, then reload this page.','redaksi-id'); ?></p></div><?php endif; ?>
    <?php // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display flag set by our own redirect after a nonce-checked save.
    if (isset($_GET['error']) && sanitize_key(wp_unslash($_GET['error'])) === 'partial'): ?><div class="notice notice-error"><p><?php esc_html_e('The settings were not saved, and the stored settings may now differ from both the old and the new values. Reload this page and check every setting, including custom rules.','redaksi-id'); ?></p></div><?php endif; ?>
    <?php if (get_option('redaksi_id_log_failed')): ?><div class="notice notice-error"><p><?php esc_html_e('Some events could not be saved. Check the log table.','redaksi-id'); ?></p></div><?php endif; ?>

    <div class="rid-panel">
    <section id="rid-status" aria-live="polite">
        <?php if ($state === 'setup'): ?>
        <h2 class="rid-steps-title"><?php echo esc_html(sprintf(
            /* translators: %s: number of steps */
            _n('%s step left', '%s steps left', $left, 'redaksi-id'), number_format_i18n($left))); ?></h2>
        <ol class="rid-steps" <?php echo $seen ? '' : 'data-rid-waiting'; ?>>
            <?php
            step('done', __('Hide personal data', 'redaksi-id'), __('On. Data is replaced with a tag such as [NAMA_1].', 'redaksi-id'), static fn() => main_switch(true));
            if ($streaming) step('warn', __('Streaming in AI Engine is still on', 'redaksi-id'), __('Until it is off, every chatbot message is refused. Afterwards replies appear all at once instead of word by word.', 'redaksi-id'), static function () { ?>
                <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                    <input type="hidden" name="action" value="redaksi_id_stream_off">
                    <?php wp_nonce_field('redaksi_id_stream_off', '_wpnonce', false); ?>
                    <button type="submit" class="button button-primary"><?php esc_html_e('Turn off streaming', 'redaksi-id'); ?></button>
                </form>
            <?php });
            elseif ($streaming === false) step('done', __('Streaming in AI Engine is off', 'redaksi-id'), __('Messages can be checked before they are sent.', 'redaksi-id'));
            if ($seen) step('done', __('Personal data in a message has been hidden', 'redaksi-id'), __('It is listed under Recent activity.', 'redaksi-id'));
            else step('todo', __('Send a test message in your chatbot', 'redaksi-id'), __('For example: HP: 0812-3456-7890. This step is ticked once the number has been hidden. If it stays open, that chatbot may not be protected.', 'redaksi-id'));
            ?>
        </ol>
        <?php else: ?>
        <div class="rid-status rid-status-<?php echo esc_attr($state); ?>">
            <span class="dashicons <?php echo $state === 'on' ? 'dashicons-shield' : 'dashicons-warning'; ?>" aria-hidden="true"></span>
            <div>
            <h2><?php
                if ($state === 'off') esc_html_e('Protection is off', 'redaksi-id');
                elseif ($state === 'attention') esc_html_e('Something needs your attention', 'redaksi-id');
                else esc_html_e('Protection is on', 'redaksi-id');
            ?></h2>
            <p><?php
                if (!$protects) esc_html_e('Personal data is only counted. The AI service still receives the original messages.', 'redaksi-id');
                elseif (!$seen) esc_html_e('No personal data has been hidden yet.', 'redaksi-id');
                else echo esc_html(sprintf(
                    /* translators: 1: "Personal data was hidden 9 times", 2: "1 message was held back", 3: number of days */
                    __('%1$s and %2$s in the last %3$d days.', 'redaksi-id'),
                    sprintf(
                        /* translators: %s: number of times */
                        _n('Personal data was hidden %s time', 'Personal data was hidden %s times', $activity['hidden'], 'redaksi-id'), number_format_i18n($activity['hidden'])),
                    sprintf(
                        /* translators: %s: number of messages */
                        _n('%s message was held back', '%s messages were held back', $activity['held'], 'redaksi-id'), number_format_i18n($activity['held'])),
                    $activity['days']));
            ?></p>
            </div>
            <?php main_switch($protects); ?>
        </div>
        <?php endif; ?>
        <?php if ($direct): ?>
        <div class="notice notice-warning inline"><p><strong><?php esc_html_e('AI Puffer chatbots are not protected.', 'redaksi-id'); ?></strong> <?php esc_html_e('They send messages straight to the AI service without going through WordPress, so Redaksi-ID cannot hide anything in them. Use a chatbot that sends through WordPress, such as AI Engine.', 'redaksi-id'); ?></p></div>
        <?php endif; ?>
        <?php // The checklist already explains refused streaming while AI Engine streams; refused function calls need their own fix.
        if ($streaming && $state === 'setup') $blocked = Plugin::blocked_recent(true);
        if ($blocked): ?>
        <div class="notice notice-warning inline"><p><?php echo esc_html(sprintf(
            /* translators: %d: number of refused requests */
            _n('%d request in the last 24 hours was refused because of streaming or function calls. Visitors see a message that the chatbot is not set up. Turn off streaming and external functions in the chatbot plugin settings.', '%d requests in the last 24 hours were refused because of streaming or function calls. Visitors see a message that the chatbot is not set up. Turn off streaming and external functions in the chatbot plugin settings.', $blocked, 'redaksi-id'), $blocked)); ?></p></div>
        <?php endif; ?>
        <?php foreach ($unlisted as $host => $time): ?>
        <div class="notice notice-warning inline"><p><?php echo esc_html(sprintf(
            /* translators: 1: host name, 2: date and time */
            __('Messages to %1$s are not protected, because this AI service is not registered (last seen %2$s). If your site uses it, add it below under Other settings, Advanced, Other AI services.', 'redaksi-id'), $host, wp_date(get_option('date_format').' '.get_option('time_format'), (int) $time))); ?></p></div>
        <?php endforeach; ?>
    </section>

    <details id="scan" class="rid-fold"<?php echo $scanned ? ' open' : ''; ?>>
        <summary><h2><?php esc_html_e('Try a message', 'redaksi-id'); ?></h2></summary>
        <form class="rid-demo" method="post" action="<?php echo esc_url(admin_url('options-general.php?page=redaksi-id').'#scan'); ?>">
            <?php wp_nonce_field('redaksi_id_scan'); ?>
            <input type="hidden" name="redaksi_id_scan" value="1">
            <div class="rid-side">
                <h3><label for="rid-scan"><?php esc_html_e('What a visitor writes','redaksi-id'); ?></label></h3>
                <textarea id="rid-scan" rows="4" name="redaksi_id_scan_text" aria-describedby="rid-scan-help"><?php echo esc_textarea($scan_text); ?></textarea>
                <button type="submit" class="button"><?php esc_html_e('Check message','redaksi-id'); ?></button>
            </div>
            <div class="rid-side rid-result" <?php echo $scanned ? 'role="status"' : ''; ?>>
                <h3><?php $protects ? esc_html_e('What the AI service would receive','redaksi-id') : esc_html_e('What it would receive with protection on','redaksi-id'); ?></h3>
                <?php if ($scan['held']): ?>
                <p class="rid-message"><strong><?php esc_html_e('Nothing. This message would be held and not sent.','redaksi-id'); ?></strong> <?php echo esc_html(Plugin::message($scan['held'])); ?></p>
                <?php else: ?>
                <p class="rid-message"><?php echo marked_tokens($scan['output']); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in marked_tokens(). ?></p>
                <p class="rid-found"><?php echo esc_html($scan['counts']
                    /* translators: %s: list of data types, for example "name, phone number" */
                    ? sprintf(__('Hidden: %s', 'redaksi-id'), type_list($scan['counts']))
                    : __('No personal data was recognized in this text.','redaksi-id')); ?></p>
                <?php endif; ?>
            </div>
            <p id="rid-scan-help" class="description"><?php esc_html_e('Try your own made-up message. It is checked on this site and is never sent or saved.','redaksi-id'); ?></p>
        </form>
        <details>
            <summary><?php esc_html_e('What does it recognize?', 'redaksi-id'); ?></summary>
            <p><?php esc_html_e('Redaksi-ID recognizes 19 data types.', 'redaksi-id'); ?> <?php echo esc_html(ucfirst(implode(', ', array_diff_key(type_names(), ['KUSTOM' => 1])))); ?>.</p>
            <p><?php esc_html_e('Most are found after a label, as in "Alamat: …". Phone numbers, emails, NIK, NPWP and card numbers need no label. Bank accounts, street addresses, vehicle plates and names are also found from the words around them.', 'redaksi-id'); ?></p>
            <p><?php esc_html_e('Messages with a one-time code, PIN, CVV, password or API key are held back completely. No filter catches everything, so data without a label can be missed.', 'redaksi-id'); ?></p>
            <p><?php esc_html_e('It works with chatbots that send messages through WordPress, such as AI Engine. AI Puffer chatbots are not protected, because they send messages directly.', 'redaksi-id'); ?></p>
        </details>
    </details>
    <?php // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only pagination of the log table. ?>
    <details id="log" class="rid-fold"<?php echo isset($_GET['logpage']) ? ' open' : ''; ?>>
    <summary><h2><?php esc_html_e('Recent activity','redaksi-id'); ?></h2></summary>
    <div class="rid-fold-body">
    <p class="rid-lead"><?php esc_html_e('Message text is never saved here, only the time, the AI service and the kind of data.','redaksi-id'); ?>
    <?php echo esc_html(sprintf(
        /* translators: %d: number of days */
        __('Entries older than %d days are deleted automatically.', 'redaksi-id'), Plugin::log_days())); ?></p>
    <table class="widefat rid-log"><thead><tr>
    <?php foreach ([__('What happened','redaksi-id'),__('AI service','redaksi-id'),__('Time','redaksi-id')] as $label): ?>
      <th scope="col"><?php echo esc_html($label); ?></th>
    <?php endforeach; ?></tr></thead><tbody>
    <?php if (!$rows): ?><tr><td colspan="3"><?php esc_html_e('Nothing yet. Send a test message in your chatbot, then reload this page.','redaksi-id'); ?></td></tr><?php endif; ?>
    <?php foreach (array_slice($rows,0,$per_page) as $row): [$tone, $what, $detail] = activity_text($row); ?><tr>
        <td><span class="rid-what rid-what-<?php echo esc_attr($tone); ?>"><?php echo esc_html($what); ?></span><?php if ($detail !== ''): ?> <span class="rid-detail"><?php echo esc_html($detail); ?></span><?php endif; ?></td>
        <td title="<?php echo esc_attr($row->host); ?>"><?php echo esc_html($row->host === '' ? '' : ($services[$row->host] ?? $row->host)); ?></td>
        <td><?php echo esc_html(get_date_from_gmt($row->waktu, get_option('date_format') . ' ' . get_option('time_format'))); ?></td>
    </tr><?php endforeach; ?>
    </tbody></table>
    <p><?php foreach ([-1=>__('Newer','redaksi-id'),1=>__('Older','redaksi-id')] as $dir=>$label):
        if (($dir<0 && $page===1) || ($dir>0 && count($rows)<=$per_page)) continue;
        ?><a class="button" href="<?php echo esc_url(add_query_arg('logpage',$page+$dir,admin_url('options-general.php?page=redaksi-id')).'#log'); ?>"><?php echo esc_html($label); ?></a> <?php endforeach; ?></p>
    </div>
    </details>
    <details id="rid-settings" class="rid-fold"<?php echo $unlisted ? ' open' : ''; ?>>
    <summary><h2><?php esc_html_e('Other settings', 'redaksi-id'); ?></h2></summary>
    <form class="rid-settings" method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
        <input type="hidden" name="action" value="redaksi_id_save">
        <?php wp_nonce_field('redaksi_id_save'); ?>
        <input type="hidden" name="settings_rev" value="<?php echo esc_attr(Plugin::settings_rev()); ?>">
        <div class="rid-row">
            <div><label for="rid-names"><?php esc_html_e('Hide names without a label','redaksi-id'); ?></label>
            <p class="description" id="rid-names-help"><?php esc_html_e('For example after Pak, Ibu, a.n. or "saya". Turn this off if visitors often ask about public figures.', 'redaksi-id'); ?></p></div>
            <input id="rid-names" class="rid-switch" type="checkbox" name="names" value="1" <?php checked($settings['names']); ?> aria-describedby="rid-names-help">
        </div>
        <div class="rid-row">
            <div><label for="rid-preview"><?php esc_html_e('Show visitors what is recognized while they type','redaksi-id'); ?></label>
            <p class="description" id="rid-preview-help"><?php esc_html_e('A short note appears under the chat field. It runs only in the visitor\'s browser, and only while personal data is being hidden.', 'redaksi-id'); ?></p></div>
            <input id="rid-preview" class="rid-switch" type="checkbox" name="preview" value="1" <?php checked($settings['preview']); ?> aria-describedby="rid-preview-help">
        </div>

        <details>
            <summary><?php esc_html_e('Data only your site uses','redaksi-id'); ?> <span class="rid-hint"><?php echo esc_html($own ? sprintf(
                /* translators: %s: number of rules */
                _n('%s added', '%s added', $own, 'redaksi-id'), number_format_i18n($own)) : __('Member number, order number, and so on', 'redaksi-id')); ?></span></summary>
            <p><label for="rid-labels"><?php esc_html_e('Words that come before the data, one per line','redaksi-id'); ?></label></p>
            <textarea id="rid-labels" class="large-text" rows="3" name="custom_labels" placeholder="Nomor anggota" aria-describedby="rid-labels-help"><?php echo esc_textarea(implode("\n",$settings['custom_labels'])); ?></textarea>
            <p class="description" id="rid-labels-help"><?php esc_html_e('With "Nomor anggota" in the list, "Nomor anggota: A-12345" becomes "Nomor anggota: [KUSTOM_1]". Everything after the colon is hidden, up to a semicolon or a new line. Up to 20 lines of 2 to 40 letters or digits.', 'redaksi-id'); ?></p>
        </details>
        <details>
            <summary><?php esc_html_e('Notice near your chatbot','redaksi-id'); ?> <span class="rid-hint"><?php esc_html_e('Tells visitors that an AI service answers', 'redaksi-id'); ?></span></summary>
            <p><?php esc_html_e('Put this shortcode on the page with your chatbot:','redaksi-id'); ?> <code>[redaksi_id_notice]</code></p>
            <p><label for="rid-notice"><?php esc_html_e('Text of the notice','redaksi-id'); ?></label></p>
            <textarea id="rid-notice" class="large-text" rows="3" name="notice" aria-describedby="rid-notice-help"><?php echo esc_textarea($settings['notice']); ?></textarea>
            <p class="description" id="rid-notice-help"><?php esc_html_e('Leave it empty to use the standard text.', 'redaksi-id'); ?></p>
        </details>
        <details id="rid-advanced" <?php echo $unlisted ? 'open' : ''; ?>>
            <summary><?php esc_html_e('Advanced','redaksi-id'); ?> <span class="rid-hint"><?php esc_html_e('Most sites never need this', 'redaksi-id'); ?></span></summary>
            <p><label for="rid-hosts"><?php esc_html_e('Other AI services, one address per line','redaksi-id'); ?></label></p>
            <textarea id="rid-hosts" class="large-text code" rows="2" name="hosts" placeholder="api.example.com" aria-describedby="rid-hosts-help"><?php echo esc_textarea(implode("\n",$settings['hosts'])); ?></textarea>
            <p class="description" id="rid-hosts-help"><?php echo esc_html(sprintf(
                /* translators: %s: list of host names */
                __('Already protected: %s.', 'redaksi-id'), implode(', ', Plugin::HOSTS))); ?></p>
            <div class="rid-row">
                <div><label for="rid-restore"><?php esc_html_e('Allow the AI to repeat one email or phone number','redaksi-id'); ?></label>
                <p class="description" id="rid-restore-help"><?php esc_html_e('Best left off. When on, one email or phone number from the last message can be put back, but only if the whole AI reply is just that contact.', 'redaksi-id'); ?></p></div>
                <input id="rid-restore" class="rid-switch" type="checkbox" name="restore_contact" value="1" <?php checked($settings['restore_contact']); ?> aria-describedby="rid-restore-help">
            </div>
            <p><label for="rid-fields"><?php esc_html_e('JSON field names to hide, one per line','redaksi-id'); ?></label></p>
            <textarea id="rid-fields" class="large-text code" rows="2" name="custom_fields" placeholder="member_id" aria-describedby="rid-fields-help"><?php echo esc_textarea(implode("\n",$settings['custom_fields'])); ?></textarea>
            <p class="description" id="rid-fields-help"><?php esc_html_e('For developers. The whole value of the field is hidden. Use 2 to 40 letters a to z or digits; request settings such as model or messages cannot be added.', 'redaksi-id'); ?></p>
            <p><label for="rid-selector"><?php esc_html_e('Chat field for the visitor note (CSS selector)','redaksi-id'); ?></label></p>
            <input id="rid-selector" class="large-text code" type="text" name="preview_selector" maxlength="300" value="<?php echo esc_attr($settings['preview_selector']===Plugin::PREVIEW_SELECTOR ? '' : $settings['preview_selector']); ?>" aria-describedby="rid-selector-help">
            <p class="description" id="rid-selector-help"><?php esc_html_e('Leave empty for AI Engine and fields with the data-redaksi-preview attribute.', 'redaksi-id'); ?></p>
        </details>
        <?php submit_button(__('Save settings','redaksi-id')); ?>
    </form>
    </details>
    </div>
    </div>
    <?php
}
