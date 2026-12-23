# Mind Gym's volume helper. Off unless you turn it on in Meds.
# Talks to Windows Core Audio for the current speaker only. Fixed commands, no other input:
#   get                       -> {"level":0.35,"muted":false,"headset":false}
#   raise <cap 10-100>        -> unmutes, then raises over 10 seconds, never above the cap, never on headsets
#   restore <level 0-100> <0|1> -> puts the level and mute back
param([Parameter(Mandatory)][ValidateSet('get','raise','restore')][string]$Do, [ValidateRange(0,100)][int]$Level = 60, [ValidateRange(0,1)][int]$Muted = 0)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
namespace MindGym {
  [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(IntPtr n); int UnregisterControlChangeNotify(IntPtr n); int GetChannelCount(out uint c);
    int SetMasterVolumeLevel(float db, IntPtr ctx); int SetMasterVolumeLevelScalar(float level, IntPtr ctx);
    int GetMasterVolumeLevel(out float db); int GetMasterVolumeLevelScalar(out float level);
    int SetChannelVolumeLevel(uint ch, float db, IntPtr ctx); int SetChannelVolumeLevelScalar(uint ch, float level, IntPtr ctx);
    int GetChannelVolumeLevel(uint ch, out float db); int GetChannelVolumeLevelScalar(uint ch, out float level);
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, IntPtr ctx); int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
  }
  [StructLayout(LayoutKind.Sequential)] struct Key { public Guid id; public int pid; }
  [StructLayout(LayoutKind.Explicit)] struct Variant { [FieldOffset(0)] public ushort type; [FieldOffset(8)] public uint number; [FieldOffset(8)] public IntPtr a; [FieldOffset(16)] public IntPtr b; }
  [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IPropertyStore { int GetCount(out int c); int GetAt(int i, out Key k); int GetValue(ref Key k, out Variant v); }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice { int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); int OpenPropertyStore(int access, out IPropertyStore s); }
  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator { int EnumAudioEndpoints(int flow, int mask, out IntPtr c); int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice d); }
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class DeviceEnumerator { }
  public class Speaker {
    IAudioEndpointVolume v; public bool Headset;
    public Speaker() {
      IMMDevice d; Marshal.ThrowExceptionForHR(((IMMDeviceEnumerator)new DeviceEnumerator()).GetDefaultAudioEndpoint(0, 1, out d));
      Guid id = typeof(IAudioEndpointVolume).GUID; object o; Marshal.ThrowExceptionForHR(d.Activate(ref id, 23, IntPtr.Zero, out o)); v = (IAudioEndpointVolume)o;
      IPropertyStore s; Marshal.ThrowExceptionForHR(d.OpenPropertyStore(0, out s));
      Key k; k.id = new Guid("1DA5D803-D492-4EDD-8C23-E0C0FFEE7F0E"); k.pid = 0; Variant x; Marshal.ThrowExceptionForHR(s.GetValue(ref k, out x));
      Headset = x.type != 19 || x.number == 3 || x.number == 5; // headphones, headset, or it won't say: treat as on your ears
    }
    public float Level { get { float x; Marshal.ThrowExceptionForHR(v.GetMasterVolumeLevelScalar(out x)); return x; } set { Marshal.ThrowExceptionForHR(v.SetMasterVolumeLevelScalar(value, IntPtr.Zero)); } }
    public bool Muted { get { bool x; Marshal.ThrowExceptionForHR(v.GetMute(out x)); return x; } set { Marshal.ThrowExceptionForHR(v.SetMute(value, IntPtr.Zero)); } }
  }
}
'@
$s = New-Object MindGym.Speaker
function Show { [Console]::Out.WriteLine((@{ level = [math]::Round($s.Level, 3); muted = $s.Muted; headset = $s.Headset } | ConvertTo-Json -Compress)); [Console]::Out.Flush() }
switch ($Do) {
  'get' { Show }
  'raise' {
    Show # the level to go back to, before anything changes
    if ($s.Headset) { exit 0 }
    $cap = [float]($Level / 100); $from = $s.Level
    if ($s.Muted) { if ($from -gt 0.1) { $from = [float][math]::Min(0.1, $cap); $s.Level = $from }; $s.Muted = $false }
    if ($from -lt $cap) { for ($i = 1; $i -le 20; $i++) { $s.Level = [float]($from + ($cap - $from) * $i / 20); Start-Sleep -Milliseconds 500 } }
  }
  'restore' { $s.Level = [float]($Level / 100); $s.Muted = [bool]$Muted; Show }
}
