/*
 * Key event logger: keeps the last KLOG_N position / keycode / layer events in RAM,
 * saves a snapshot to settings flash on demand, and types the saved snapshot out as text.
 *
 * SPDX-License-Identifier: MIT
 */

#define DT_DRV_COMPAT zmk_behavior_klog

#include <string.h>
#include <zephyr/device.h>
#include <zephyr/kernel.h>
#include <zephyr/settings/settings.h>
#include <zephyr/logging/log.h>
#include <drivers/behavior.h>

#include <zmk/behavior.h>
#include <zmk/keymap.h>
#include <zmk/event_manager.h>
#include <zmk/events/position_state_changed.h>
#include <zmk/events/keycode_state_changed.h>
#include <zmk/events/layer_state_changed.h>
#include <dt-bindings/zmk/hid_usage_pages.h>
#include <dt-bindings/zmk/hid_usage.h>

LOG_MODULE_DECLARE(zmk, CONFIG_ZMK_LOG_LEVEL);

#if DT_HAS_COMPAT_STATUS_OKAY(DT_DRV_COMPAT)

#define KLOG_N 20
#define KLOG_VERSION 1
#define KLOG_TEXT_MAX 700

#define KLOG_ACTION_SAVE 0
#define KLOG_ACTION_TYPE 1

enum klog_type {
    KLOG_POS = 'p',
    KLOG_KEY = 'k',
    KLOG_LAYER = 'y',
};

struct klog_entry {
    uint32_t ms;
    uint16_t value; /* position, keycode or layer id */
    uint8_t type;   /* enum klog_type */
    uint8_t down;   /* 1 = press / layer on, 0 = release / layer off */
    uint8_t layer;  /* highest active layer when recorded */
    uint8_t pad;
};

struct klog_snapshot {
    uint8_t version;
    uint8_t count;
    struct klog_entry e[KLOG_N]; /* oldest first */
};

static struct klog_entry ring[KLOG_N];
static uint8_t ring_next;
static uint8_t ring_count;
static struct k_spinlock ring_lock;

static struct klog_snapshot snap;
static bool snap_valid;

static volatile bool typing;
static char text[KLOG_TEXT_MAX];
static size_t text_len;
static size_t text_pos;
static bool key_is_down;

static void record(uint8_t type, uint16_t value, bool down, int64_t ts) {
    uint8_t layer = zmk_keymap_highest_layer_active();
    k_spinlock_key_t key = k_spin_lock(&ring_lock);
    ring[ring_next] = (struct klog_entry){
        .ms = (uint32_t)ts, .value = value, .type = type, .down = down, .layer = layer};
    ring_next = (ring_next + 1) % KLOG_N;
    if (ring_count < KLOG_N) {
        ring_count++;
    }
    k_spin_unlock(&ring_lock, key);
}

static int klog_listener(const zmk_event_t *eh) {
    const struct zmk_position_state_changed *p = as_zmk_position_state_changed(eh);
    if (p) {
        record(KLOG_POS, p->position, p->state, p->timestamp);
        return ZMK_EV_EVENT_BUBBLE;
    }

    const struct zmk_keycode_state_changed *k = as_zmk_keycode_state_changed(eh);
    if (k) {
        if (!typing) { /* don't log the keys we type ourselves */
            record(KLOG_KEY, (uint16_t)k->keycode, k->state, k->timestamp);
        }
        return ZMK_EV_EVENT_BUBBLE;
    }

    const struct zmk_layer_state_changed *l = as_zmk_layer_state_changed(eh);
    if (l) {
        record(KLOG_LAYER, l->layer, l->state, l->timestamp);
    }
    return ZMK_EV_EVENT_BUBBLE;
}

ZMK_LISTENER(klog, klog_listener);
ZMK_SUBSCRIPTION(klog, zmk_position_state_changed);
ZMK_SUBSCRIPTION(klog, zmk_keycode_state_changed);
ZMK_SUBSCRIPTION(klog, zmk_layer_state_changed);

/* ---- save to flash ---- */

static void save_work_handler(struct k_work *work) {
    int err = settings_save_one("klog/snap", &snap, sizeof(snap));
    if (err) {
        LOG_ERR("klog: saving snapshot failed (%d)", err);
    }
}

static K_WORK_DELAYABLE_DEFINE(save_work, save_work_handler);

static void take_snapshot(void) {
    k_spinlock_key_t key = k_spin_lock(&ring_lock);
    memset(&snap, 0, sizeof(snap));
    snap.version = KLOG_VERSION;
    snap.count = ring_count;
    uint8_t start = (ring_next + KLOG_N - ring_count) % KLOG_N;
    for (uint8_t i = 0; i < ring_count; i++) {
        snap.e[i] = ring[(start + i) % KLOG_N];
    }
    k_spin_unlock(&ring_lock, key);
    snap_valid = true;
    k_work_reschedule(&save_work, K_MSEC(100));
}

#if IS_ENABLED(CONFIG_SETTINGS)
static int klog_settings_set(const char *name, size_t len, settings_read_cb read_cb,
                             void *cb_arg) {
    if (settings_name_steq(name, "snap", NULL)) {
        if (len != sizeof(snap)) {
            return -EINVAL;
        }
        struct klog_snapshot tmp;
        int err = read_cb(cb_arg, &tmp, sizeof(tmp));
        if (err < 0) {
            return err;
        }
        if (tmp.version == KLOG_VERSION && tmp.count <= KLOG_N) {
            snap = tmp;
            snap_valid = true;
        }
    }
    return 0;
}

SETTINGS_STATIC_HANDLER_DEFINE(klog, "klog", NULL, klog_settings_set, NULL, NULL);
#endif

/* ---- type out ---- */

static void put_char(char c) {
    if (text_len < sizeof(text) - 1) {
        text[text_len++] = c;
    }
}

static void put_str(const char *s) {
    while (*s) {
        put_char(*s++);
    }
}

static void put_num(uint32_t n) {
    char tmp[11];
    int i = 0;
    do {
        tmp[i++] = '0' + (n % 10);
        n /= 10;
    } while (n && i < (int)sizeof(tmp));
    while (i) {
        put_char(tmp[--i]);
    }
}

static void build_text(void) {
    text_len = 0;
    text_pos = 0;
    put_str("klog\n");
    if (!snap_valid || snap.count == 0) {
        put_str("empty\n");
    } else {
        /* line: <ms> <p|k|y> <value> <d|u> l<layer>   (d = down/on, u = up/off) */
        for (uint8_t i = 0; i < snap.count; i++) {
            const struct klog_entry *e = &snap.e[i];
            put_num(e->ms);
            put_char(' ');
            put_char(e->type);
            put_char(' ');
            put_num(e->value);
            put_char(' ');
            put_char(e->down ? 'd' : 'u');
            put_str(" l");
            put_num(e->layer);
            put_char('\n');
        }
    }
    text[text_len] = '\0';
}

static bool char_to_usage(char c, uint32_t *usage) {
    uint32_t id;
    if (c >= 'a' && c <= 'z') {
        id = HID_USAGE_KEY_KEYBOARD_A + (c - 'a');
    } else if (c >= '1' && c <= '9') {
        id = HID_USAGE_KEY_KEYBOARD_1_AND_EXCLAMATION + (c - '1');
    } else if (c == '0') {
        id = HID_USAGE_KEY_KEYBOARD_0_AND_RIGHT_PARENTHESIS;
    } else if (c == ' ') {
        id = HID_USAGE_KEY_KEYBOARD_SPACEBAR;
    } else if (c == '\n') {
        id = HID_USAGE_KEY_KEYBOARD_RETURN_ENTER;
    } else {
        return false;
    }
    *usage = ZMK_HID_USAGE(HID_USAGE_KEY, id);
    return true;
}

static void type_work_handler(struct k_work *work);
static K_WORK_DELAYABLE_DEFINE(type_work, type_work_handler);

static void type_work_handler(struct k_work *work) {
    static uint32_t usage;

    if (key_is_down) {
        raise_zmk_keycode_state_changed_from_encoded(usage, false, k_uptime_get());
        key_is_down = false;
        text_pos++;
    }

    while (text_pos < text_len && !char_to_usage(text[text_pos], &usage)) {
        text_pos++;
    }

    if (text_pos >= text_len) {
        typing = false;
        return;
    }

    raise_zmk_keycode_state_changed_from_encoded(usage, true, k_uptime_get());
    key_is_down = true;
    k_work_reschedule(&type_work, K_MSEC(CONFIG_ZMK_KLOG_TYPE_DELAY_MS));
}

static void start_typing(void) {
    if (typing) {
        return;
    }
    build_text();
    key_is_down = false;
    typing = true;
    k_work_reschedule(&type_work, K_MSEC(CONFIG_ZMK_KLOG_TYPE_DELAY_MS));
}

/* ---- behavior ---- */

static int on_klog_pressed(struct zmk_behavior_binding *binding,
                           struct zmk_behavior_binding_event event) {
    switch (binding->param1) {
    case KLOG_ACTION_SAVE:
        take_snapshot();
        break;
    case KLOG_ACTION_TYPE:
        start_typing();
        break;
    default:
        return -ENOTSUP;
    }
    return ZMK_BEHAVIOR_OPAQUE;
}

static int on_klog_released(struct zmk_behavior_binding *binding,
                            struct zmk_behavior_binding_event event) {
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api klog_driver_api = {
    .binding_pressed = on_klog_pressed,
    .binding_released = on_klog_released,
};

BEHAVIOR_DT_INST_DEFINE(0, NULL, NULL, NULL, NULL, POST_KERNEL, CONFIG_KERNEL_INIT_PRIORITY_DEFAULT,
                        &klog_driver_api);

#endif /* DT_HAS_COMPAT_STATUS_OKAY(DT_DRV_COMPAT) */
