use super::Kind;
use std::process::Command;

pub fn kind() -> Option<Kind> {
    let route = output("/sbin/route", &["-n", "get", "default"])?;
    let device = route.lines().find_map(|line| line.trim().strip_prefix("interface: "))?;
    kind_of(device, &output("/usr/sbin/networksetup", &["-listallhardwareports"])?)
}

fn output(program: &str, args: &[&str]) -> Option<String> {
    let output = Command::new(program).args(args).output().ok()?;
    String::from_utf8(output.stdout).ok()
}

/// `ports` lists each port's name on one line and its device on the next.
fn kind_of(device: &str, ports: &str) -> Option<Kind> {
    let mut port = "";
    for line in ports.lines() {
        if let Some(name) = line.strip_prefix("Hardware Port: ") {
            port = name;
        } else if line.strip_prefix("Device: ") == Some(device) {
            // A cable's port can be named after its adapter, such as "USB 10/100/1000 LAN".
            return Some(if port == "Wi-Fi" { Kind::Wifi } else { Kind::Ethernet });
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_port_in_use() {
        let ports = "\nHardware Port: USB 10/100/1000 LAN\nDevice: en3\nEthernet Address: 1a:5e\n\nHardware Port: Wi-Fi\nDevice: en0\n";
        assert_eq!(kind_of("en3", ports), Some(Kind::Ethernet));
        assert_eq!(kind_of("en0", ports), Some(Kind::Wifi));
        assert_eq!(kind_of("utun4", ports), None); // a VPN
    }

    /// Prints what this computer uses: cargo test this_computer -- --nocapture
    #[test]
    fn this_computer() {
        println!("connection: {:?}", kind());
    }
}
