//! What the supervisor does when the app's window process ends. Kept apart so it can be tested anywhere.

/// Exit codes the window process uses to ask for something.
pub const ENTER: u32 = 70;
pub const LEAVE: u32 = 71;
/// The emergency keys, in debug builds: leave, and switch exam mode off.
pub const RELEASED: u32 = 72;

const MAX_CRASHES: u32 = 5;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Mode {
    /// The student's own desktop. Locking moves to the exam desktop.
    Normal,
    /// The separate desktop, with nothing else on it.
    Exam,
    /// The student's own desktop, locking there because the exam desktop didn't work.
    InPlace,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Launch {
    pub mode: Mode,
    /// We moved the window ourselves, so it isn't the student closing the test.
    pub moved: bool,
    pub exam_off: bool,
}

pub const FIRST: Launch = Launch { mode: Mode::Normal, moved: false, exam_off: false };

/// `ready`: the page had loaded and locked. `crashes`: earlier ones on the exam desktop.
/// None: the app is done.
pub fn next(mode: Mode, code: u32, ready: bool, crashes: u32) -> Option<Launch> {
    let moved = |mode| Some(Launch { mode, moved: true, exam_off: false });
    match (mode, code) {
        (Mode::Normal, ENTER) => moved(Mode::Exam),
        (Mode::Exam, LEAVE) => moved(Mode::Normal),
        (Mode::Exam, RELEASED) => Some(Launch { mode: Mode::Normal, moved: true, exam_off: true }),
        (Mode::Exam, _) if !ready => moved(Mode::InPlace),
        (Mode::Exam, _) if crashes < MAX_CRASHES => Some(Launch { mode: Mode::Exam, moved: false, exam_off: false }),
        (Mode::Exam, _) => Some(Launch { mode: Mode::InPlace, moved: false, exam_off: false }),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moves_in_and_out() {
        assert_eq!(next(FIRST.mode, ENTER, false, 0).unwrap().mode, Mode::Exam);
        let back = next(Mode::Exam, LEAVE, true, 0).unwrap();
        assert_eq!((back.mode, back.moved, back.exam_off), (Mode::Normal, true, false));
        assert!(next(Mode::Exam, RELEASED, true, 0).unwrap().exam_off);
    }

    #[test]
    fn closing_the_app_ends_it() {
        assert_eq!(next(Mode::Normal, 0, false, 0), None);
        assert_eq!(next(Mode::InPlace, 1, true, 0), None);
    }

    #[test]
    fn a_crash_stays_in_the_exam_and_counts_as_closing() {
        let again = next(Mode::Exam, 1, true, 0).unwrap();
        assert_eq!((again.mode, again.moved), (Mode::Exam, false));
        assert_eq!(next(Mode::Exam, 0, true, 0).unwrap().mode, Mode::Exam); // exit code 0 is no way out
    }

    #[test]
    fn never_stuck_on_a_desktop_that_does_not_work() {
        assert_eq!(next(Mode::Exam, 1, false, 0).unwrap().mode, Mode::InPlace);
        assert_eq!(next(Mode::Exam, 1, true, MAX_CRASHES).unwrap().mode, Mode::InPlace);
    }
}
