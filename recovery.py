"""Startup guidance. Only share known codes and package versions with the dialog."""
import errno
import os
import subprocess
import sys


HELP = {
    "busy": ("This profile is already open",
             "Choose Quit in ChatGPT or Extra, then try again. Closing the window can leave it running.",
             "To keep your current session open, start Sandbox with separate settings and sign-in."),
    "stale": ("ChatGPT closed while reopening this profile",
              "Extra found a lock from an earlier session. Quit both apps, then try again.",
              "If this continues, restart your computer. Leave the lock in place."),
    "lock-access": ("Extra couldn't read the profile lock",
                    "Check that your account can access the profile folder. Try again after restoring access.",
                    "Keep the lock in place. Avoid running ChatGPT as root."),
    "owner": ("Extra couldn't confirm who has this profile open",
              "Quit ChatGPT and Extra on any computer using this profile, then try again.",
              "Leave the lock in place. If this continues, copy the details and report the problem."),
    "lock": ("The profile lock looks unusual",
             "Quit ChatGPT and Extra on all devices using this profile. Restart your computer if needed.",
             "Leave the lock file in place to protect your session."),
    "building": ("Extra is preparing another window",
                 "Wait for the first launch to finish, then try again if you still need this window.",
                 "The first launch after an update takes longer."),
    "picker": ("The model menu has changed",
               "Themes still work. Continue with ChatGPT’s own model menu. Extra’s search, filters and stars will be unavailable.",
               "Your saved favourites stay in place. Update Extra to restore these controls."),
    "layout": ("This desktop layout is unfamiliar",
               "Extra stopped before applying changes. Use standard ChatGPT while you check for an Extra update.",
               "If you already have the latest release, report the details below to the Extra maintainer."),
    "changed": ("ChatGPT updated during setup",
                "Wait for your package manager to finish, then try again.",
                "Extra discarded the unfinished copy."),
    "space": ("Extra needs more disk space",
              "Free about 5 GiB on the drive that holds your cache, then try again.",
              "Quit both Extra profiles before removing old build folders. Leave your profile folders alone."),
    "access": ("Extra couldn’t access its files",
               "Check that your user can write to the cache and run programs from it.",
               "Use a writable, executable cache location. Avoid running ChatGPT as root."),
    "missing": ("A required file is missing",
                "Check that chatgpt-bin from OpenAI, chatgpt-desktop-extra, asar, nodejs and acorn are installed.",
                "Reinstall the missing package, then try again."),
    "archive": ("Extra couldn’t prepare the desktop",
                "Check free space and finish any pending updates. Run pacman -Qkk chatgpt-bin asar to check the files.",
                "Reinstall damaged packages before retrying."),
    "exit": ("ChatGPT closed during startup",
             "Try standard ChatGPT. If it opens, check for an Extra update and test Sandbox.",
             "If both fail, restart your desktop session and check the ChatGPT installation."),
    "other": ("Extra couldn’t start",
              "Finish pending updates and try again. If this continues, run chatgpt-desktop-extra --prepare in a terminal.",
              "Include the details below when reporting the issue. Keep your profile and chat history private."),
}


def classify(error):
    if isinstance(error, BlockingIOError):
        return "building"
    if isinstance(error, FileNotFoundError):
        return "missing"
    if isinstance(error, PermissionError) or getattr(error, "errno", None) == errno.EROFS:
        return "access"
    if getattr(error, "errno", None) in (errno.ENOSPC, errno.EDQUOT):
        return "space"
    if isinstance(error, subprocess.CalledProcessError):
        if b"ENOSPC" in (error.stderr or b"") or b"No space left" in (error.stderr or b""):
            return "space"
        return "missing" if b"MODULE_NOT_FOUND" in (error.stderr or b"") else "archive"
    if isinstance(error, subprocess.TimeoutExpired):
        return "archive"
    return str(error) if isinstance(error, ValueError) and str(error) in HELP else "other"


def dialog(code, details, sandbox):
    from PyQt6.QtCore import Qt
    from PyQt6.QtGui import QIcon
    from PyQt6.QtWidgets import QApplication, QDialog, QLabel, QPushButton, QVBoxLayout, QHBoxLayout

    app = QApplication([])
    window = QDialog()
    window.setWindowTitle("ChatGPT Extra")
    window.setWindowIcon(QIcon.fromTheme("chatgpt"))
    layout = QVBoxLayout(window)
    layout.setContentsMargins(24, 22, 24, 20)
    layout.setSpacing(14)
    title, message, tip = HELP[code]
    if sandbox and code == "busy":
        tip = "Sandbox is already in use. Switch to its existing window or quit it and retry."
    width = min(app.primaryScreen().availableGeometry().width() - 72,
                60 * window.fontMetrics().averageCharWidth())
    for text, scale, bold in [("ChatGPT Extra   /   " + ("Sandbox" if sandbox else "Main profile"), 1, True),
                              (title, 1.45, True), (message, 1, False), (tip, 1, False),
                              (details, 0.93, False)]:
        label = QLabel(text)
        label.setTextFormat(Qt.TextFormat.PlainText)
        label.setWordWrap(True)
        label.setFixedWidth(width)
        font = label.font()
        font.setPointSizeF(font.pointSizeF() * scale)
        font.setBold(bold)
        label.setFont(font)
        label.setTextInteractionFlags(Qt.TextInteractionFlag.TextSelectableByMouse)
        layout.addWidget(label)

    buttons = QHBoxLayout()
    layout.addLayout(buttons)
    copy = QPushButton("Copy details")
    def copy_details():
        app.clipboard().setText(title + "\n" + details)
        copy.setText("Copied")
    copy.clicked.connect(copy_details)
    buttons.addWidget(copy)
    buttons.addStretch()
    actions = [("Close", 0)]
    if code == "picker":
        actions.append(("Continue with themes", 1))
    elif code in ("busy", "lock", "lock-access", "owner", "stale") and not sandbox:
        actions.extend([("Open Sandbox", 2), ("Try again", 3)])
    elif code in ("building", "changed", "space", "access", "busy", "lock", "lock-access", "owner", "stale"):
        actions.append(("Try again", 3))
    elif not sandbox and os.access("/usr/bin/chatgpt", os.X_OK):
        actions.append(("Open ChatGPT", 4))
    for name, result in actions:
        button = QPushButton(name)
        button.clicked.connect(lambda _, value=result: window.done(value))
        buttons.addWidget(button)
    if buttons.sizeHint().width() > width:
        buttons.setDirection(QHBoxLayout.Direction.TopToBottom)
    button.setDefault(True)
    button.setFocus()
    return window.exec()


if __name__ == "__main__":
    # Reserve normal Python failures for the plain-text fallback.
    sys.exit(20 + dialog(sys.argv[1], sys.argv[2], sys.argv[3] == "sandbox"))
