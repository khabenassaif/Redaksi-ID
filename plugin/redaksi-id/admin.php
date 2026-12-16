<?php
namespace RedaksiID;
defined('ABSPATH') || exit;

// Open warnings show as a count on the plugin's own menu item, not as notices on other screens (directory guideline 11).
add_action('admin_menu',static function () {
    $count = 0;
    if (current_user_can('manage_options')) $count = (Plugin::blocked_recent() ? 1 : 0) + count(Plugin::unlisted_hosts(Plugin::settings()));
    $title = 'Redaksi-ID' . ($count ? sprintf(' <span class="awaiting-mod count-%1$d"><span class="pending-count">%2$s</span></span>', $count, esc_html(number_format_i18n($count))) : '');
    add_options_page('Redaksi-ID',$title,'manage_options','redaksi-id',__NAMESPACE__ . '\dashboard');
});

add_action('admin_post_redaksi_id_save', static function () {
    if (!current_user_can('manage_options')) wp_die(esc_html__('Access denied.', 'redaksi-id'));
    check_admin_referer('redaksi_id_save');
    foreach (['mode','notice','hosts','custom_labels','custom_fields','settings_rev'] as $key) {
        if (isset($_POST[$key]) && !is_string($_POST[$key])) wp_die(esc_html__('Access denied.', 'redaksi-id'));
    }
    $page = admin_url('options-general.php?page=redaksi-id');
    $stale = esc_html__('These settings were changed in another session after you opened this page. Reload the page and make your change again.', 'redaksi-id');
    $mode = isset($_POST['mode']) ? sanitize_key(wp_unslash($_POST['mode'])) : '';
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
    if (!in_array($mode,['redaksi','monitor'],true) || !$notice) wp_die(esc_html__('Select a mode and enter a notice.', 'redaksi-id'));
    // The prefilled default is stored empty, so visitors keep getting it in their site's language.
    if (trim($notice) === trim(Plugin::notice())) $notice = '';
    $confirm_monitor=$mode==='monitor';
    $restore_contact=$mode==='redaksi' && isset($_POST['restore_contact']) && sanitize_key(wp_unslash($_POST['restore_contact']))==='1';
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
    if (($labels_in !== null || $fields_in !== null) && !isset($_POST['settings_rev'])) wp_die($stale); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above.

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
    if (isset($_POST['settings_rev']) && !hash_equals(Plugin::settings_rev(), sanitize_key(wp_unslash($_POST['settings_rev'])))) {
        Plugin::unlock($lock);
        wp_die($stale); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above.
    }
    $old = Plugin::settings();
    $custom_labels = $labels_in ?? $old['custom_labels'];
    $custom_fields = $fields_in ?? $old['custom_fields'];
    $intended = compact('mode','hosts','notice','restore_contact','confirm_monitor','names','custom_labels','custom_fields','preview','preview_selector');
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
    $done(add_query_arg(array_filter(['saved' => 1, 'discarded' => $discarded]), $page));
});

function dashboard(): void {
    global $wpdb;
    if (!current_user_can('manage_options')) return;
    $settings = Plugin::settings();
    $scan = null;
    $scan_default = 'Halo, saya Budi Santoso. NIK 3273014508060001, HP 0812-3456-7890, email budi@contoh.test. Transfer ke BCA 1234567890 a.n. Budi Santoso, alamat Jl. Merdeka No. 10.';
    if (isset($_POST['redaksi_id_scan'])) {
        check_admin_referer('redaksi_id_scan');
        // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- checked as typed, like an outgoing message: sanitizing would strip markup the check must see. Kept in memory only and escaped on output.
        $scan_text = is_string($_POST['redaksi_id_scan_text'] ?? null) ? wp_unslash($_POST['redaksi_id_scan_text']) : '';
        if ($scan_text !== '') $scan = Plugin::inspect($scan_text, $settings['names']) + ['input' => $scan_text];
    }
    // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only pagination of the log table.
    $page = max(1,absint(wp_unslash($_GET['logpage'] ?? 1)));
    // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- reads the plugin's own log table.
    $rows = $wpdb->get_results($wpdb->prepare("SELECT * FROM %i ORDER BY id DESC LIMIT 21 OFFSET %d",$wpdb->prefix.'redaksi_id_log',($page-1)*20));
    $reasons = ['stream'=>__('Streaming','redaksi-id'),'tools'=>__('Function calls','redaksi-id'),'secret'=>__('Access secret','redaksi-id'),'policy'=>__('Risky instruction','redaksi-id'),'active'=>__('Active content','redaksi-id'),'format'=>__('Unsupported format','redaksi-id'),'size'=>__('Too large','redaksi-id'),'error'=>__('Filter error','redaksi-id')];
    $blocked = Plugin::blocked_recent();
    $unlisted = Plugin::unlisted_hosts($settings);
    $events = ['input_guard'=>__('Message blocked','redaksi-id'),'output_guard'=>__('Response blocked','redaksi-id'),'contact_policy'=>__('Contact recovery changed','redaksi-id'),'name_policy'=>__('Name detection changed','redaksi-id'),'custom_rules'=>__('Custom rules changed','redaksi-id'),'transport'=>__('Transport rejected','redaksi-id'),'request'=>__('Request','redaksi-id'),'mode'=>__('Mode change','redaksi-id'),'filter_error'=>__('Filter failed','redaksi-id'),'response_error'=>__('Restoration failed','redaksi-id')];
    ?>
    <div class="wrap">
    <h1>Redaksi-ID <small><?php echo esc_html(Plugin::VERSION); ?></small></h1>
    <?php if ($settings['mode']==='monitor'): ?>
    <div class="notice notice-warning inline"><p><?php esc_html_e('Monitor is active. Original messages are forwarded and AI responses are unrestricted. Use Redaction for public chats.', 'redaksi-id'); ?></p></div>
    <?php endif; ?>
    <?php if ($blocked): ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html(sprintf(
        /* translators: %d: number of refused requests */
        _n('%d request in the last 24 hours was refused because of streaming or function calls. Visitors see a message that the chatbot is not set up. Turn off streaming and external functions in the chatbot plugin settings.', '%d requests in the last 24 hours were refused because of streaming or function calls. Visitors see a message that the chatbot is not set up. Turn off streaming and external functions in the chatbot plugin settings.', $blocked, 'redaksi-id'), $blocked)); ?></p></div>
    <?php endif; ?>
    <?php foreach ($unlisted as $host => $time): ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html(sprintf(
        /* translators: 1: host name, 2: date and time */
        __('A request that looks like an AI API call went to %1$s, which is not registered, so it was not filtered (last seen %2$s). If the site uses this AI service, add it to Additional hosts.', 'redaksi-id'), $host, wp_date(get_option('date_format').' '.get_option('time_format'), (int) $time))); ?></p></div>
    <?php endforeach; ?>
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
    if (isset($_GET['error']) && sanitize_key(wp_unslash($_GET['error'])) === 'partial'): ?><div class="notice notice-error"><p><?php esc_html_e('The settings were not saved, and the stored settings may now differ from both the old and the new values. Reload this page and check every setting, including custom rules.','redaksi-id'); ?></p></div><?php endif; ?>
    <?php if (get_option('redaksi_id_log_failed')): ?><div class="notice notice-error"><p><?php esc_html_e('Some events could not be saved. Check the log table.','redaksi-id'); ?></p></div><?php endif; ?>
    <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
        <input type="hidden" name="action" value="redaksi_id_save">
        <?php wp_nonce_field('redaksi_id_save'); ?>
        <input type="hidden" name="settings_rev" value="<?php echo esc_attr(Plugin::settings_rev()); ?>">
        <fieldset>
            <legend><h2><?php esc_html_e('Protection mode','redaksi-id'); ?></h2></legend>
            <p><label><input type="radio" name="mode" value="redaksi" <?php checked($settings['mode'],'redaksi'); ?>> <?php esc_html_e('Redaction replaces data with tokens. Requests stop if filtering fails.','redaksi-id'); ?></label></p>
            <p><label><input type="radio" name="mode" value="monitor" <?php checked($settings['mode'],'monitor'); ?>> <?php esc_html_e('Monitor records only types and counts. The original data still goes to the AI service.','redaksi-id'); ?></label></p>
        </fieldset>
        <p><?php esc_html_e('Redaction keeps tokens masked, rejects recognized high-risk instructions and restricts function calls and streaming. Monitor disables message and response protection.', 'redaksi-id'); ?></p>
        <details><summary><?php esc_html_e('Sensitive data coverage', 'redaksi-id'); ?></summary>
            <p><?php esc_html_e('Redaction recognizes 19 data types. Label names, addresses, dates of birth, family cards, passports, driver licenses, vehicle plates, student IDs, bank and virtual accounts, health insurance, medical record numbers and diagnoses. Follow each Indonesian label with a colon and separate fields with a semicolon or line break.', 'redaksi-id'); ?></p>
            <p><?php esc_html_e('Without a label, Redaksi also recognizes account numbers after a bank name, full plate numbers after a vehicle word, street addresses with a house or block number, and names after a form of address or a self-introduction when name detection is on.', 'redaksi-id'); ?></p>
            <p><?php esc_html_e('Redaction holds messages and replies with recognized one-time codes, PINs, CVV codes, passwords, API keys or session tokens. Use synthetic data. Unlabelled values can be missed.', 'redaksi-id'); ?></p>
        </details>
        <p><label><input type="checkbox" name="names" value="1" <?php checked($settings['names']); ?>> <?php esc_html_e('Mask unlabelled names, for example after Bapak, Ibu, a.n. or a self-introduction.', 'redaksi-id'); ?></label></p>
        <p class="description"><?php esc_html_e('Turn this off if visitors often ask about public figures, because their names can be masked too. Name detection applies only to outgoing messages, not AI replies.', 'redaksi-id'); ?></p>
        <p><label><input type="checkbox" name="restore_contact" value="1" <?php checked($settings['restore_contact']); ?>> <?php esc_html_e('Allow recovery of a single email address or phone number from the last visitor message.', 'redaksi-id'); ?></label></p>
        <p class="description"><?php esc_html_e('Leave this off for maximum privacy. When enabled, only one email or phone token can be recovered as the entire final response. All other types stay masked.', 'redaksi-id'); ?></p>
        <h2><?php esc_html_e('Live preview for visitors','redaksi-id'); ?></h2>
        <p><label><input type="checkbox" name="preview" value="1" <?php checked($settings['preview']); ?>> <?php esc_html_e('Show visitors which personal data Redaksi-ID recognizes while they type in the chat field.', 'redaksi-id'); ?></label></p>
        <p class="description"><?php esc_html_e('Runs only in the visitor\'s browser and only in Redaction mode. The field is not changed; masking still happens on the server.', 'redaksi-id'); ?></p>
        <p><label for="rid-selector"><?php esc_html_e('Chat fields (CSS selector). Leave empty for AI Engine, AI Puffer and fields with the data-redaksi-preview attribute.', 'redaksi-id'); ?></label>
        <input id="rid-selector" class="large-text code" type="text" name="preview_selector" maxlength="300" value="<?php echo esc_attr($settings['preview_selector']===Plugin::PREVIEW_SELECTOR ? '' : $settings['preview_selector']); ?>" placeholder="<?php echo esc_attr(Plugin::PREVIEW_SELECTOR); ?>"></p>
        <h2><?php esc_html_e('Custom rules','redaksi-id'); ?></h2>
        <p class="description"><?php esc_html_e('Add data that only your site uses, such as a member number. One per line, up to 20 each. Values are masked as KUSTOM. Words are matched literally; patterns are not supported.', 'redaksi-id'); ?></p>
        <p><label for="rid-labels"><?php esc_html_e('Labels: the value after the label and a colon or equals sign is masked, up to the next semicolon or line break.', 'redaksi-id'); ?></label>
        <textarea id="rid-labels" class="large-text code" rows="3" name="custom_labels" placeholder="Nomor anggota"><?php echo esc_textarea(implode("\n",$settings['custom_labels'])); ?></textarea></p>
        <p><label for="rid-fields"><?php esc_html_e('JSON field names: the whole value of these fields is masked.', 'redaksi-id'); ?></label>
        <textarea id="rid-fields" class="large-text code" rows="3" name="custom_fields" placeholder="member_id"><?php echo esc_textarea(implode("\n",$settings['custom_fields'])); ?></textarea></p>
        <p class="description"><?php esc_html_e('Lines that do not fit are discarded when you save, and the page says how many. A label has 2 to 40 letters, digits, spaces, dots, slashes, underscores or hyphens and starts with a letter or digit. A JSON field name has 2 to 40 ASCII letters (a to z) or digits once spaces, dots, underscores and hyphens are removed. Request controls such as stream, model or messages cannot be custom fields.', 'redaksi-id'); ?></p>
        <h2><?php esc_html_e('Destination hosts','redaksi-id'); ?></h2>
        <p><?php echo esc_html(implode(', ',Plugin::HOSTS)); ?></p>
        <p><label for="rid-hosts"><?php esc_html_e('Additional hosts, one per line. Example api.example.com','redaksi-id'); ?></label></p>
        <textarea id="rid-hosts" class="large-text code" rows="3" name="hosts"><?php echo esc_textarea(implode("\n",$settings['hosts'])); ?></textarea>
        <h2><label for="rid-notice"><?php esc_html_e('Visitor notice','redaksi-id'); ?></label></h2>
        <p><?php esc_html_e('Place this shortcode near the AI message field.','redaksi-id'); ?> <code>[redaksi_id_notice]</code></p>
        <textarea id="rid-notice" class="large-text" rows="3" name="notice" required><?php echo esc_textarea($settings['notice']); ?></textarea>
        <?php submit_button(__('Save settings','redaksi-id')); ?>
    </form>
    <h2 id="scan"><?php esc_html_e('Self-test','redaksi-id'); ?></h2>
    <p><?php esc_html_e('Paste a fictional message to see what Redaction would mask. It runs on this site and is never sent or logged.','redaksi-id'); ?></p>
    <form method="post" action="<?php echo esc_url(admin_url('options-general.php?page=redaksi-id').'#scan'); ?>">
        <?php wp_nonce_field('redaksi_id_scan'); ?>
        <input type="hidden" name="redaksi_id_scan" value="1">
        <p><label for="rid-scan" class="screen-reader-text"><?php esc_html_e('Message to check','redaksi-id'); ?></label>
        <textarea id="rid-scan" class="large-text code" rows="4" name="redaksi_id_scan_text"><?php echo esc_textarea($scan ? $scan['input'] : $scan_default); ?></textarea></p>
        <?php submit_button(__('Check message','redaksi-id'),'secondary'); ?>
    </form>
    <?php if ($scan): ?>
        <?php if ($scan['held']): ?>
        <div class="notice notice-error inline"><p><strong><?php esc_html_e('This message would be held and not sent.','redaksi-id'); ?></strong> <?php echo esc_html(Plugin::message($scan['held'])); ?></p></div>
        <?php else: $total = array_sum($scan['counts']); ?>
        <p><strong><?php echo esc_html(sprintf(
            /* translators: %d: number of masked items */
            _n('%d item masked.','%d items masked.',$total,'redaksi-id'),$total)); ?></strong>
        <?php if (!$total): esc_html_e('No personal data was recognized in this text.','redaksi-id'); endif; ?></p>
        <?php if ($scan['counts']): $parts=[]; foreach ($scan['counts'] as $type=>$n) $parts[]=$type.' × '.(int)$n; ?>
        <p><?php echo esc_html(implode(', ',$parts)); ?></p>
        <?php endif; ?>
        <p><label for="rid-scan-out" class="screen-reader-text"><?php esc_html_e('Masked result','redaksi-id'); ?></label>
        <textarea id="rid-scan-out" class="large-text code" rows="4" readonly><?php echo esc_textarea($scan['output']); ?></textarea></p>
        <?php endif; ?>
    <?php endif; ?>
    <h2 id="log"><?php esc_html_e('Data flow log','redaksi-id'); ?></h2>
    <p><?php esc_html_e('Only requests through the WordPress HTTP API are logged. Token restoration requires a complete response without streaming.','redaksi-id'); ?>
    <?php echo esc_html(sprintf(
        /* translators: %d: number of days */
        __('Log rows older than %d days are deleted automatically every day.', 'redaksi-id'), Plugin::log_days())); ?></p>
    <div style="overflow-x:auto" tabindex="0" role="region" aria-labelledby="log">
    <table class="widefat striped"><thead><tr>
    <?php foreach ([__('Site time','redaksi-id'),__('Event','redaksi-id'),__('Host','redaksi-id'),__('Type and count','redaksi-id'),__('Reason','redaksi-id'),__('Mode','redaksi-id')] as $label): ?>
      <th scope="col"><?php echo esc_html($label); ?></th>
    <?php endforeach; ?></tr></thead><tbody>
    <?php if (!$rows): ?><tr><td colspan="6"><?php esc_html_e('No requests yet.','redaksi-id'); ?></td></tr><?php endif; ?>
    <?php foreach (array_slice($rows,0,20) as $row):
        $data = [];
        foreach ((array)json_decode($row->counts,true) as $k=>$n) $data[] = $k . ' × ' . (int)$n;
    ?><tr>
        <td><?php echo esc_html(get_date_from_gmt($row->waktu)); ?></td>
        <td><?php echo esc_html($events[$row->event] ?? '—'); ?></td>
        <td><?php echo esc_html($row->host ?: '—'); ?></td>
        <td><?php echo esc_html(implode(', ',$data) ?: '—'); ?></td>
        <td><?php echo esc_html($reasons[$row->reason ?? ''] ?? '—'); ?></td>
        <td><?php echo esc_html(ucfirst($row->mode)); ?></td>
    </tr><?php endforeach; ?>
    </tbody></table></div>
    <p><?php foreach ([-1=>__('Newer','redaksi-id'),1=>__('Older','redaksi-id')] as $dir=>$label):
        if (($dir<0 && $page===1) || ($dir>0 && count($rows)<=20)) continue;
        ?><a class="button" href="<?php echo esc_url(add_query_arg('logpage',$page+$dir,admin_url('options-general.php?page=redaksi-id')).'#log'); ?>"><?php echo esc_html($label); ?></a> <?php endforeach; ?></p>
    </div>
    <?php
}
