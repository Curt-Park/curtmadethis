#!/bin/zsh -f
# Keeps the builders and their tunnel running on the Mac mini, also after a restart. Run there once, from an admin account:  sudo zsh service.sh
# Nothing runs with admin rights: both run as the plain account "anywhere".
set -eu
[[ $EUID -eq 0 ]] || { echo "Please run it with sudo."; exit 1; }
home=/Users/anywhere
write() { # name, command
  cat > /Library/LaunchDaemons/fun.curtmadethis.$1.plist <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>fun.curtmadethis.$1</string>
<key>UserName</key><string>anywhere</string>
<key>ProgramArguments</key><array><string>/bin/zsh</string><string>-f</string><string>-c</string><string>$2</string></array>
<key>EnvironmentVariables</key><dict><key>HOME</key><string>$home</string><key>PATH</key><string>$home/node/bin:/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>15</integer>
<key>StandardOutPath</key><string>$home/$1.log</string><key>StandardErrorPath</key><string>$home/$1.log</string>
</dict></plist>
P
  chown root:wheel /Library/LaunchDaemons/fun.curtmadethis.$1.plist; chmod 644 /Library/LaunchDaemons/fun.curtmadethis.$1.plist
  launchctl bootout system/fun.curtmadethis.$1 2>/dev/null || true
  launchctl bootstrap system /Library/LaunchDaemons/fun.curtmadethis.$1.plist
}
write builders ". $home/keys.env; . $home/front.env; if [ -f $home/bot.env ]; then . $home/bot.env; fi; cd $home/site/builder; exec node server.mjs"
write tunnel ". $home/tunnel.env; exec $home/bin/cloudflared tunnel --no-autoupdate run"
sleep 5; for name in builders tunnel; do launchctl print system/fun.curtmadethis.$name | grep -E "state =|pid =" | head -2; done
