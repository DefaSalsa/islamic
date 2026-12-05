<?php
// Baca dan tulis CSV serta XLSX tanpa library tambahan.
// XLSX membutuhkan ekstensi zip (ZipArchive), yang umumnya sudah aktif di shared hosting.

// ---------- Baca ----------

function baca_berkas(string $path, string $namaAsli): array {
    $ext = strtolower(pathinfo($namaAsli, PATHINFO_EXTENSION));
    if ($ext === 'xlsx') return baca_xlsx($path);
    if ($ext === 'csv') return baca_csv($path);
    throw new InvalidArgumentException('Format berkas harus .csv atau .xlsx');
}

function baca_csv(string $path): array {
    $isi = (string)file_get_contents($path);
    if (str_starts_with($isi, "\xEF\xBB\xBF")) $isi = substr($isi, 3); // buang BOM

    $baris = array_values(array_filter(preg_split('/\r\n|\n|\r/', $isi), fn($b) => trim($b) !== ''));
    if (!$baris) return [];

    // Deteksi pemisah: titik koma (Excel Indonesia) atau koma
    $pemisah = substr_count($baris[0], ';') > substr_count($baris[0], ',') ? ';' : ',';
    return array_map(fn($b) => str_getcsv($b, $pemisah, '"', '\\'), $baris);
}

function baca_xlsx(string $path): array {
    if (!class_exists('ZipArchive')) {
        throw new RuntimeException('Server belum mendukung XLSX. Simpan sebagai CSV lalu impor lagi.');
    }
    $zip = new ZipArchive();
    if ($zip->open($path) !== true) throw new InvalidArgumentException('Berkas XLSX rusak.');

    // Teks bersama (shared strings)
    $ss = [];
    $xmlSS = $zip->getFromName('xl/sharedStrings.xml');
    if ($xmlSS !== false) {
        $x = simplexml_load_string($xmlSS);
        foreach ($x->si as $si) {
            $teks = '';
            foreach ($si->xpath('.//*[local-name()="t"]') ?: [] as $t) $teks .= (string)$t;
            $ss[] = $teks;
        }
    }

    $sheet = $zip->getFromName('xl/worksheets/sheet1.xml');
    $zip->close();
    if ($sheet === false) throw new InvalidArgumentException('Lembar pertama tidak ditemukan di XLSX.');

    $x = simplexml_load_string($sheet);
    $rows = [];
    foreach ($x->sheetData->row as $row) {
        $sel = [];
        foreach ($row->c as $c) {
            $huruf = preg_replace('/\d+/', '', (string)$c['r']);
            $idx = kolom_index($huruf);
            $tipe = (string)$c['t'];
            if ($tipe === 's') {
                $nilai = $ss[(int)$c->v] ?? '';
            } elseif ($tipe === 'inlineStr') {
                $nilai = '';
                foreach ($c->is->xpath('.//*[local-name()="t"]') ?: [] as $t) $nilai .= (string)$t;
            } else {
                $nilai = (string)$c->v;
            }
            $sel[$idx] = $nilai;
        }
        if ($sel) {
            $maks = max(array_keys($sel));
            $rows[] = array_map(fn($i) => $sel[$i] ?? '', range(0, $maks));
        }
    }
    return $rows;
}

function kolom_index(string $huruf): int {
    $n = 0;
    foreach (str_split(strtoupper($huruf)) as $c) $n = $n * 26 + (ord($c) - 64);
    return $n - 1;
}

function nama_kolom(int $i): string {
    $s = '';
    $i++;
    while ($i > 0) {
        $s = chr(65 + (($i - 1) % 26)) . $s;
        $i = intdiv($i - 1, 26);
    }
    return $s;
}

// ---------- Tulis ----------

// Nama lembar XLSX: maksimal 31 karakter, tanpa : \ / ? * [ ], dan tidak boleh sama dengan lembar lain
function nama_sheet(string $nama, array $sudah): string {
    $bersih = trim((string)preg_replace('/[\\\\\/\?\*\[\]:]/', ' ', $nama));
    if ($bersih === '') $bersih = 'Tanpa Kelas';
    $bersih = mb_substr($bersih, 0, 28);
    $calon = $bersih;
    $n = 2;
    while (in_array($calon, $sudah, true)) {
        $calon = mb_substr($bersih, 0, 26) . ' ' . $n++;
    }
    return $calon;
}

// $sheets: [nama lembar => daftar baris]. Setiap lembar jadi satu tab di Excel.
function tulis_xlsx(array $sheets, string $pathOut): void {
    if (!class_exists('ZipArchive')) throw new RuntimeException('Server belum mendukung XLSX.');
    $zip = new ZipArchive();
    if ($zip->open($pathOut, ZipArchive::OVERWRITE) !== true) throw new RuntimeException('Gagal membuat XLSX.');

    $hdr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    $override = '';
    $lembar = '';
    $relasi = '';
    $i = 0;
    foreach ($sheets as $nama => $rows) {
        $i++;
        $override .= '<Override PartName="/xl/worksheets/sheet' . $i . '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
        $lembar .= '<sheet name="' . htmlspecialchars((string)$nama, ENT_XML1 | ENT_QUOTES, 'UTF-8') . '" sheetId="' . $i . '" r:id="rId' . $i . '"/>';
        $relasi .= '<Relationship Id="rId' . $i . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' . $i . '.xml"/>';

        $xml = $hdr . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
        foreach (array_values($rows) as $r_i => $r) {
            $xml .= '<row r="' . ($r_i + 1) . '">';
            foreach (array_values($r) as $j => $v) {
                $ref = nama_kolom($j) . ($r_i + 1);
                $teks = htmlspecialchars((string)$v, ENT_XML1 | ENT_QUOTES, 'UTF-8');
                $xml .= '<c r="' . $ref . '" t="inlineStr"><is><t xml:space="preserve">' . $teks . '</t></is></c>';
            }
            $xml .= '</row>';
        }
        $xml .= '</sheetData></worksheet>';
        $zip->addFromString('xl/worksheets/sheet' . $i . '.xml', $xml);
    }
    if ($i === 0) {
        // Minimal satu lembar supaya berkas tetap valid
        $sheets = ['Data' => []];
        $i = 1;
        $override = '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
        $lembar = '<sheet name="Data" sheetId="1" r:id="rId1"/>';
        $relasi = '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>';
        $zip->addFromString('xl/worksheets/sheet1.xml', $hdr . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>');
    }

    $zip->addFromString('[Content_Types].xml', $hdr
        . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        . '<Default Extension="xml" ContentType="application/xml"/>'
        . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        . $override
        . '</Types>');
    $zip->addFromString('_rels/.rels', $hdr
        . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        . '</Relationships>');
    $zip->addFromString('xl/workbook.xml', $hdr
        . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        . '<sheets>' . $lembar . '</sheets></workbook>');
    $zip->addFromString('xl/_rels/workbook.xml.rels', $hdr
        . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        . $relasi
        . '</Relationships>');
    $zip->close();
}

// Kirim tabel sebagai file unduhan.
// $rows: daftar baris (satu lembar), atau [nama lembar => daftar baris] (satu lembar per nama).
// XLSX: tiap nama lembar jadi tab. CSV: semua lembar digabung, header hanya dari lembar pertama.
function kirim_tabel(array $rows, string $format, string $namaFile): void {
    $sheets = array_is_list($rows) ? ['Data' => $rows] : $rows;

    if ($format === 'xlsx') {
        $tmp = tempnam(DB_DIR, 'xls');
        tulis_xlsx($sheets, $tmp);
        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header('Content-Disposition: attachment; filename="' . $namaFile . '.xlsx"');
        header('Content-Length: ' . filesize($tmp));
        readfile($tmp);
        unlink($tmp);
    } else {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $namaFile . '.csv"');
        echo "\xEF\xBB\xBF";
        $out = fopen('php://output', 'w');
        $headerDitulis = false;
        foreach ($sheets as $baris) {
            foreach ($baris as $i => $r) {
                if ($i === 0) {
                    if ($headerDitulis) continue;
                    $headerDitulis = true;
                }
                fputcsv($out, $r, ';');
            }
        }
        fclose($out);
    }
    exit;
}
