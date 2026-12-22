use super::Kind;
use windows::Win32::NetworkManagement::IpHelper::{
    GetBestInterface, GetIfEntry2, IF_TYPE_ETHERNET_CSMACD, IF_TYPE_IEEE80211, MIB_IF_ROW2,
};

/// Any public address: Windows only looks up which way it would send, and sends nothing.
const SOMEWHERE: u32 = u32::from_ne_bytes([1, 1, 1, 1]);

pub fn kind() -> Option<Kind> {
    let mut index = 0;
    if unsafe { GetBestInterface(SOMEWHERE, &mut index) } != 0 {
        return None;
    }
    let mut adapter = MIB_IF_ROW2 { InterfaceIndex: index, ..Default::default() };
    unsafe { GetIfEntry2(&mut adapter) }.ok().ok()?;
    match adapter.Type {
        IF_TYPE_ETHERNET_CSMACD => Some(Kind::Ethernet),
        IF_TYPE_IEEE80211 => Some(Kind::Wifi),
        _ => None,
    }
}
