pkgname=chatgpt-desktop-extra
pkgver=0.5.0
pkgrel=1
url='https://build.maxwell.cloud/brent/chatgpt-desktop-extra'
license=('MIT' 'Apache-2.0')
pkgdesc='Animated themes, search and model favourites for the official ChatGPT Linux desktop'
arch=('x86_64')
depends=('chatgpt-bin>=26.1212.42035' 'asar' 'python' 'coreutils' 'python-pyqt6' 'nodejs' 'acorn')
options=('!debug')

# Package only the launcher and UI sources, never the upstream app.
package() {
    cd "$startdir"
    local app="$pkgdir/usr/lib/$pkgname"
    install -Dm755 extra.py "$app/extra.py"
    install -Dm644 -t "$app" recovery.py archive.py housekeeping.py picker.cjs
    node tools/assets.mjs "$app/ui"
    install -Dm644 -t "$pkgdir/usr/lib/systemd/user" tools/chatgpt-extra-prepare.{service,path}
    local notices="$pkgdir/usr/share/licenses/$pkgname"
    install -Dm644 -t "$notices" LICENSE THIRD_PARTY.md
    install -Dm644 -t "$notices/licenses" licenses/{Apache-2.0,Claude-Desktop-Extra,three}.txt
    install -Dm644 -t "$pkgdir/usr/share/applications" chatgpt-desktop-extra{,-sandbox}.desktop
    install -d "$pkgdir/usr/bin"
    ln -s "../lib/$pkgname/extra.py" "$pkgdir/usr/bin/$pkgname"
}
