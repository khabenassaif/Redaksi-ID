<?php
defined('WP_UNINSTALL_PLUGIN') || exit;
global $wpdb;
// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.SchemaChange -- removes the plugin's own table on uninstall.
$wpdb->query($wpdb->prepare('DROP TABLE IF EXISTS %i',$wpdb->prefix.'redaksi_id_log'));
delete_option('redaksi_id_settings');
delete_option('redaksi_id_log_failed');
delete_option('redaksi_id_unlisted');
delete_option('redaksi_id_db');
delete_option('redaksi_id_rules');
delete_option('redaksi_id_rules_pending');
delete_option('redaksi_id_save_lock');
wp_clear_scheduled_hook('redaksi_id_prune');
