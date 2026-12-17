/**
 * Redaksi-ID live preview. Shows the visitor which personal data will be masked before a chat
 * message is sent. It runs only in the browser: it never changes the field and never sends
 * anything. The real masking happens on the server when the AI plugin sends the request.
 */
(function (window, document) {
	'use strict';
	var config = window.redaksiIdPreview || {};
	var engine = window.RedaksiIDEngine;
	if (!engine || typeof config.selector !== 'string' || !config.selector) {
		return;
	}

	function escapeRegExp(text) {
		return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	}

	// The site owner's labels, matched literally, as in Filter.php.
	var labels = (config.labels || []).map(function (label) {
		return String(label).trim().split(/[ _-]+/).filter(Boolean).map(escapeRegExp).join('[ _-]+');
	}).filter(Boolean);
	// The whole value up to the next semicolon or line break, at any length, unless an earlier pass
	// already turned the entire value into one token (same rule as Filter.php).
	var labelRule = labels.length ? new RegExp('(^|[^\\p{L}\\p{N}_])((?:' + labels.join('|') + ')[ \\t]*[:=][ \\t]*)(?!\\[[A-Z]+_\\d+\\][ \\t]*(?:[;\\r\\n]|$))([^\\r\\n;]*[^\\s;])', 'giu') : null;

	// Same order as the server: built-in data, then the site's labels, then names.
	function mask(text) {
		var out = engine.redact(text).masked;
		if (labelRule) {
			// Token numbers already in the text are skipped, as Filter::reserve() does.
			var taken = {};
			(text + ' ' + out).replace(/\[KUSTOM_(\d+)\]/gi, function (all, n) {
				taken[n] = true;
				return all;
			});
			var next = 0;
			var values = Object.create(null);
			out = out.replace(labelRule, function (all, before, label, value) {
				// Spaces after the separator can shift the match; a value that is only a token stays.
				if (/^\s*\[[A-Z]+_\d+\]\s*$/i.test(value)) {
					return all;
				}
				if (!values[value]) {
					do {
						next += 1;
					} while (taken[next]);
					values[value] = '[KUSTOM_' + next + ']';
				}
				return before + label + values[value];
			});
		}
		return config.names ? engine.hybridRedact(out).masked : out;
	}

	function count(original, masked) {
		var seen = {};
		var tokens = masked.match(/\[[A-Z]+_\d+\]/g) || [];
		var n = 0;
		tokens.forEach(function (token) {
			if (!seen[token] && original.indexOf(token) === -1) {
				seen[token] = true;
				n += 1;
			}
		});
		return n;
	}

	function matches(element) {
		try {
			return element.matches(config.selector);
		} catch (error) {
			return false;
		}
	}

	// Chat plugins often put the field in a row with its send button. Place the panel below
	// that whole row so it does not squeeze the field; inside a column it can follow the field.
	function sideBySide(element) {
		var style = window.getComputedStyle(element);
		if (/grid/.test(style.display)) {
			return true;
		}
		return /flex/.test(style.display) && !/column/.test(style.flexDirection || '');
	}
	function anchor(field) {
		var node = field;
		while (node.parentElement && node.parentElement !== document.body && sideBySide(node.parentElement)) {
			node = node.parentElement;
		}
		return node;
	}

	// The nearest painted background behind the panel decides between the light and the dark look.
	function onDark(element) {
		for (var node = element; node; node = node.parentElement) {
			var part = /^rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?\)$/.exec(window.getComputedStyle(node).backgroundColor || '');
			if (part && (part[4] === undefined || Number(part[4]) > 0.5)) {
				return 0.299 * part[1] + 0.587 * part[2] + 0.114 * part[3] < 128;
			}
		}
		return false;
	}

	function follow(panel) {
		panel.classList.toggle('redaksi-id-preview-dark', onDark(panel.parentElement));
	}

	// Show the masked text with the tokens made here marked. Built from text nodes only, never HTML.
	function fill(target, masked, original) {
		target.textContent = '';
		masked.split(/(\[[A-Z]+_\d+\])/).forEach(function (part, index) {
			if (index % 2 && original.indexOf(part) === -1) {
				var token = document.createElement('span');
				token.className = 'redaksi-id-preview-token';
				token.textContent = part;
				target.appendChild(token);
			} else if (part) {
				target.appendChild(document.createTextNode(part));
			}
		});
	}

	var panels = new WeakMap();
	function panelFor(field) {
		var panel = panels.get(field);
		if (!panel || !panel.isConnected) {
			panel = document.createElement('div');
			panel.className = 'redaksi-id-preview';
			panel.setAttribute('role', 'status');
			panel.setAttribute('aria-live', 'polite');
			panel.hidden = true;
			var summary = document.createElement('strong');
			summary.className = 'redaksi-id-preview-summary';
			var text = document.createElement('div');
			text.className = 'redaksi-id-preview-text';
			var note = document.createElement('small');
			note.className = 'redaksi-id-preview-note';
			note.textContent = config.note || '';
			panel.appendChild(summary);
			panel.appendChild(text);
			panel.appendChild(note);
			anchor(field).insertAdjacentElement('afterend', panel);
			panels.set(field, panel);
		}
		return panel;
	}

	// The panel holds a copy of the draft. Hide and empty it whenever it has nothing to show.
	function hide(panel) {
		panel.hidden = true;
		panel.childNodes[1].textContent = '';
	}

	// Chat plugins often clear or replace the field after sending, without an input event.
	// While a panel is visible, check its field twice a second so the copy goes with the draft.
	var watched = new WeakMap();
	var shown = new WeakMap();
	function watch(field) {
		if (watched.get(field)) {
			return;
		}
		var timer = window.setInterval(function () {
			var panel = panels.get(field);
			if (!field.isConnected) {
				if (panel) {
					panel.remove();
				}
				panels.delete(field);
			} else if (panel && !panel.hidden && field.value === shown.get(field)) {
				// The text is the same; the chat may have switched between light and dark.
				follow(panel);
				return;
			} else if (panel && !panel.hidden) {
				update(field);
				return;
			}
			window.clearInterval(timer);
			watched.delete(field);
		}, 500);
		watched.set(field, timer);
	}

	function update(field) {
		var original = String(field.value || '');
		// The text the panel was last computed from, so the watcher can tell when the field changes.
		shown.set(field, field.value);
		var panel = panelFor(field);
		if (original.trim() === '' || original.length > 20000) {
			hide(panel);
			return;
		}
		var masked;
		try {
			masked = mask(original);
		} catch (error) {
			hide(panel);
			return;
		}
		var n = count(original, masked);
		if (!n) {
			hide(panel);
			return;
		}
		panel.firstChild.textContent = (n === 1 ? config.one : config.other).replace('%d', String(n));
		fill(panel.childNodes[1], masked, original);
		follow(panel);
		panel.hidden = false;
		watch(field);
	}

	var timers = new WeakMap();
	document.addEventListener('input', function (event) {
		var field = event.target;
		if (!field || (field.tagName !== 'TEXTAREA' && field.tagName !== 'INPUT') || !matches(field)) {
			return;
		}
		window.clearTimeout(timers.get(field));
		timers.set(field, window.setTimeout(function () {
			update(field);
		}, 250));
	}, true);
})(window, document);
