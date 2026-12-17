# Troca o ícone de um .exe usando só funções do próprio Windows (kernel32), sem baixar ferramentas.
# Uso: powershell -ExecutionPolicy Bypass -File set-icon.ps1 -Exe arquivo.exe -Ico icone.ico [-List]
param([Parameter(Mandatory)][string]$Exe, [string]$Ico, [switch]$List)
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @"
using System; using System.IO; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class IconRes {
  delegate bool EnumNameProc(IntPtr h, IntPtr type, IntPtr name, IntPtr p);
  delegate bool EnumLangProc(IntPtr h, IntPtr type, IntPtr name, ushort lang, IntPtr p);
  [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)] static extern IntPtr LoadLibraryEx(string f, IntPtr r, uint flags);
  [DllImport("kernel32.dll")] static extern bool FreeLibrary(IntPtr h);
  [DllImport("kernel32.dll", SetLastError=true)] static extern bool EnumResourceNames(IntPtr h, IntPtr type, EnumNameProc cb, IntPtr p);
  [DllImport("kernel32.dll", SetLastError=true)] static extern bool EnumResourceLanguages(IntPtr h, IntPtr type, IntPtr name, EnumLangProc cb, IntPtr p);
  [DllImport("kernel32.dll", SetLastError=true)] static extern IntPtr FindResourceEx(IntPtr h, IntPtr type, IntPtr name, ushort lang);
  [DllImport("kernel32.dll", SetLastError=true)] static extern IntPtr LoadResource(IntPtr h, IntPtr r);
  [DllImport("kernel32.dll", SetLastError=true)] static extern IntPtr LockResource(IntPtr r);
  [DllImport("kernel32.dll", SetLastError=true)] static extern uint SizeofResource(IntPtr h, IntPtr r);
  [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)] static extern IntPtr BeginUpdateResource(string f, bool del);
  [DllImport("kernel32.dll", SetLastError=true)] static extern bool UpdateResource(IntPtr h, IntPtr type, IntPtr name, ushort lang, byte[] data, uint size);
  [DllImport("kernel32.dll", SetLastError=true)] static extern bool EndUpdateResource(IntPtr h, bool discard);
  static readonly IntPtr RT_ICON = (IntPtr)3, RT_GROUP_ICON = (IntPtr)14;

  public class Group { public int Id; public ushort Lang; public List<int> Icons = new List<int>(); }

  // Lista os grupos de ícone (só os de número) e os ícones de cada um
  public static List<Group> Read(string exe) {
    var res = new List<Group>();
    IntPtr h = LoadLibraryEx(exe, IntPtr.Zero, 0x2 | 0x20);
    if (h == IntPtr.Zero) throw new Exception("não abriu o exe: " + Marshal.GetLastWin32Error());
    try {
      var names = new List<IntPtr>();
      EnumResourceNames(h, RT_GROUP_ICON, (m, t, n, p) => { names.Add(n); return true; }, IntPtr.Zero);
      foreach (var n in names) {
        if (((long)n >> 16) != 0) throw new Exception("grupo de ícone com nome (não numérico) não suportado");
        var langs = new List<ushort>();
        EnumResourceLanguages(h, RT_GROUP_ICON, n, (m, t, nn, l, p) => { langs.Add(l); return true; }, IntPtr.Zero);
        foreach (var l in langs) {
          IntPtr r = FindResourceEx(h, RT_GROUP_ICON, n, l);
          int size = (int)SizeofResource(h, r); byte[] d = new byte[size];
          Marshal.Copy(LockResource(LoadResource(h, r)), d, 0, size);
          var g = new Group { Id = (int)(long)n, Lang = l };
          int count = BitConverter.ToUInt16(d, 4);
          for (int i = 0; i < count; i++) g.Icons.Add(BitConverter.ToUInt16(d, 6 + i * 14 + 12));
          res.Add(g);
        }
      }
    } finally { FreeLibrary(h); }
    return res;
  }

  // Apaga os ícones antigos e grava os do .ico no lugar do primeiro grupo (o que o Windows mostra)
  public static string Write(string exe, string ico) {
    var groups = Read(exe);
    if (groups.Count == 0) throw new Exception("o exe não tem ícone para trocar");
    groups.Sort((a, b) => a.Id.CompareTo(b.Id));
    var main = groups[0];
    byte[] f = File.ReadAllBytes(ico);
    int n = BitConverter.ToUInt16(f, 4);
    int next = 1; foreach (var g in groups) foreach (var i in g.Icons) if (i >= next) next = i + 1;
    IntPtr h = BeginUpdateResource(exe, false);
    if (h == IntPtr.Zero) throw new Exception("BeginUpdateResource falhou: " + Marshal.GetLastWin32Error());
    try {
      foreach (var i in main.Icons) UpdateResource(h, RT_ICON, (IntPtr)i, main.Lang, null, 0);
      var grp = new MemoryStream(); var w = new BinaryWriter(grp);
      w.Write((ushort)0); w.Write((ushort)1); w.Write((ushort)n);
      for (int k = 0; k < n; k++) {
        int e = 6 + k * 16;
        int len = BitConverter.ToInt32(f, e + 8), off = BitConverter.ToInt32(f, e + 12);
        byte[] img = new byte[len]; Array.Copy(f, off, img, 0, len);
        int id = next + k;
        if (!UpdateResource(h, RT_ICON, (IntPtr)id, main.Lang, img, (uint)len)) throw new Exception("ícone " + id + ": " + Marshal.GetLastWin32Error());
        w.Write(f, e, 12);            // largura, altura, cores, reservado, planos, bits, tamanho
        w.Write((ushort)id);
      }
      byte[] gd = grp.ToArray();
      if (!UpdateResource(h, RT_GROUP_ICON, (IntPtr)main.Id, main.Lang, gd, (uint)gd.Length)) throw new Exception("grupo: " + Marshal.GetLastWin32Error());
    } catch { EndUpdateResource(h, true); throw; }
    if (!EndUpdateResource(h, false)) throw new Exception("EndUpdateResource falhou: " + Marshal.GetLastWin32Error());
    return "grupo " + main.Id + " (idioma " + main.Lang + ") trocado por " + n + " imagens";
  }
}
"@

$Exe = (Resolve-Path $Exe).Path
if ($List) { [IconRes]::Read($Exe) | ForEach-Object { "grupo $($_.Id) idioma $($_.Lang): ícones $($_.Icons -join ',')" }; exit }
$Ico = (Resolve-Path $Ico).Path
[IconRes]::Write($Exe, $Ico)
