//! Which keys the Windows hook drops while locked. Kept apart from the hook so it can be tested anywhere.

#[derive(Debug, PartialEq)]
pub enum Action {
    Pass,
    Block,
    /// Debug builds only: the way out if the page hangs.
    Release,
}

#[derive(Clone, Copy, Default)]
pub struct Held {
    pub alt: bool,
    pub ctrl: bool,
    pub shift: bool,
}

/// `key` is a Windows virtual-key code.
pub fn action(key: u32, held: Held) -> Action {
    const TAB: u32 = 0x09;
    const ESCAPE: u32 = 0x1B;
    const SPACE: u32 = 0x20;
    const PRINT_SCREEN: u32 = 0x2C;
    const F4: u32 = 0x73;
    const F5: u32 = 0x74;
    const F7: u32 = 0x76; // offers caret browsing
    const P: u32 = 0x50;
    const R: u32 = 0x52;
    const U: u32 = 0x55;

    if cfg!(debug_assertions) && key == U && held.alt && held.ctrl && held.shift {
        return Action::Release;
    }
    // AltGr arrives as Ctrl+Alt, and types characters on many layouts.
    let ctrl_only = held.ctrl && !held.alt;
    let blocked = match key {
        // Both Windows keys, and the menu key (a right-click).
        0x5B..=0x5D => true,
        // Browser, mail, media player and app launch keys.
        0xA6..=0xAC | 0xB4..=0xB7 => true,
        PRINT_SCREEN | F5 | F7 => true,
        TAB | F4 | SPACE => held.alt,
        // Alt+Esc, the Start menu (Ctrl+Esc) and Task Manager (Ctrl+Shift+Esc).
        ESCAPE => held.alt || held.ctrl,
        // Print opens a file dialog; reload counts as closing the test.
        P | R => ctrl_only,
        _ => false,
    };
    if blocked { Action::Block } else { Action::Pass }
}

#[cfg(test)]
mod tests {
    use super::*;

    const NONE: Held = Held { alt: false, ctrl: false, shift: false };
    const ALT: Held = Held { alt: true, ..NONE };
    const CTRL: Held = Held { ctrl: true, ..NONE };

    #[test]
    fn blocks_ways_out() {
        for (key, held) in [
            (0x5B, NONE), // Win
            (0x09, ALT),  // Alt+Tab
            (0x73, ALT),  // Alt+F4
            (0x1B, ALT),  // Alt+Esc
            (0x1B, CTRL), // Ctrl+Esc
            (0x1B, Held { shift: true, ..CTRL }), // Task Manager
            (0x2C, NONE), // Print Screen
            (0x50, CTRL), // Ctrl+P
        ] {
            assert_eq!(action(key, held), Action::Block, "{key:#x}");
        }
    }

    #[test]
    fn keeps_what_coding_needs() {
        for (key, held) in [
            (0x09, NONE), // Tab
            (0x09, Held { shift: true, ..NONE }),
            (0x1B, NONE), // Esc
            (0x20, NONE), // Space
            (0x50, NONE), // p
            (0x5A, CTRL), // Ctrl+Z
            (0x0D, CTRL), // Ctrl+Enter runs the code
            (0x4A, CTRL), // Ctrl+J opens the notes
            (0x26, ALT),  // Alt+Up moves a line
            (0x50, Held { alt: true, ..CTRL }), // AltGr+P
        ] {
            assert_eq!(action(key, held), Action::Pass, "{key:#x}");
        }
    }

    #[test]
    fn has_a_way_out_in_debug_builds() {
        assert_eq!(action(0x55, Held { alt: true, ctrl: true, shift: true }), Action::Release);
    }
}
