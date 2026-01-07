const defaultMappingRules = [
  { match: "PrimeTime Suite für 8+Küche/WIFI", id: "00632" },
  { match: "PrimeTime: Suite für 2 + Küche", id: "00632" },
  { match: "PrimeTimeSuite:Küche+WiFi+Modern", id: "00632" },
  { match: "PrimeTimeSute:Küche+WiFi+modern", id: "00632" },
  { match: "PrimeTimeSuites | Nähe Messe&Hbf", id: "00631" },
  { match: "NewYork Suite für 4+Küche/WIFI", id: "00633" },
  { match: "Paris Suite für 4+Küche/WIFI", id: "00633" },
  { match: "London Suite für 4+Küche/WIFI", id: "00633" },
  { match: "Prime Art Gallery Apartment | Zentrale Lage Essen", id: "00634" },
  { match: "PrimeTime Suite für 4+Küche/WIFI/Parkplatz", id: "00635" },
  { match: "Modern & zentral | Nähe Messe | Küche + WLAN", id: "00636" }
];

const defaultStreetMap = {
  "00631": "Opernplatz 15",
  "00632": "Mülheimer Str. 15",
  "00633": "Haskenstr. 44",
  "00634": "Mülheimer Str. 17",
  "00635": "Heibauerfeld 13",
  "00636": "Osnabrücker Str. 5"
};

const STORAGE_KEYS = {
  rules: "airbnbMappingRules",
  streets: "airbnbStreetMap"
};

const state = {
  rows: [],
  output: [],
  mappings: {
    rules: [],
    streets: {}
  }
};

const csvInput = document.getElementById("csvFile");
const previewBtn = document.getElementById("previewBtn");
const downloadBtn = document.getElementById("downloadBtn");
const statusEl = document.getElementById("status");
const tableHead = document.querySelector("#previewTable thead");
const tableBody = document.querySelector("#previewTable tbody");

const openMappingBtn = document.getElementById("openMappingBtn");
const resetMappingBtn = document.getElementById("resetMappingBtn");
const mappingOverlay = document.getElementById("mappingOverlay");
const closeOverlayBtn = document.getElementById("closeOverlayBtn");
const cancelMappingBtn = document.getElementById("cancelMappingBtn");
const saveMappingBtn = document.getElementById("saveMappingBtn");
const addRuleBtn = document.getElementById("addRuleBtn");
const addStreetBtn = document.getElementById("addStreetBtn");
const ruleList = document.getElementById("ruleList");
const streetList = document.getElementById("streetList");

function setStatus(message, tone = "") {
  statusEl.textContent = message;
  statusEl.dataset.tone = tone;
}

function loadStoredMappings() {
  let rules = defaultMappingRules;
  let streets = defaultStreetMap;

  try {
    const storedRules = JSON.parse(localStorage.getItem(STORAGE_KEYS.rules));
    if (Array.isArray(storedRules) && storedRules.length) {
      rules = storedRules;
    }
  } catch (error) {
    rules = defaultMappingRules;
  }

  try {
    const storedStreets = JSON.parse(localStorage.getItem(STORAGE_KEYS.streets));
    if (storedStreets && typeof storedStreets === "object") {
      streets = storedStreets;
    }
  } catch (error) {
    streets = defaultStreetMap;
  }

  state.mappings = {
    rules: rules.map((rule) => ({ match: rule.match || "", id: rule.id || "" })),
    streets: { ...streets }
  };
}

function saveStoredMappings() {
  localStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(state.mappings.rules));
  localStorage.setItem(STORAGE_KEYS.streets, JSON.stringify(state.mappings.streets));
}

function parseCsv(text) {
  const rows = [];
  const cleanedText = String(text || "").replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(cleanedText);
  let current = "";
  let inQuotes = false;
  let row = [];

  for (let i = 0; i < cleanedText.length; i += 1) {
    const char = cleanedText[i];
    const next = cleanedText[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      row.push(current);
      current = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        i += 1;
      }
      row.push(current);
      current = "";
      if (row.length > 1 || row[0] !== "") {
        rows.push(row);
      }
      row = [];
    } else {
      current += char;
    }
  }

  if (current.length || row.length) {
    row.push(current);
    rows.push(row);
  }

  if (!rows.length) {
    return [];
  }

  const headers = rows[0].map((header) => header.trim());
  const dataRows = rows.slice(1).map((data) => {
    const entry = {};
    headers.forEach((header, index) => {
      entry[header] = data[index] !== undefined ? data[index] : "";
    });
    return entry;
  });

  return { headers, rows: dataRows };
}

function parseCurrency(value) {
  if (value === null || value === undefined) {
    return 0;
  }
  const raw = String(value)
    .replace(/[^0-9,.-]/g, "")
    .replace(/\s+/g, "")
    .trim();

  if (!raw) {
    return 0;
  }

  let normalized = raw;
  const hasComma = raw.includes(",");
  const hasDot = raw.includes(".");

  if (hasComma && hasDot) {
    normalized = raw.replace(/\./g, "").replace(/,/g, ".");
  } else if (hasComma && !hasDot) {
    normalized = raw.replace(/,/g, ".");
  }

  const number = Number.parseFloat(normalized);
  return Number.isNaN(number) ? 0 : number;
}

function detectDelimiter(text) {
  let comma = 0;
  let semicolon = 0;
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    }
    if (!inQuotes) {
      if (char === ",") {
        comma += 1;
      }
      if (char === ";") {
        semicolon += 1;
      }
      if (char === "\n") {
        break;
      }
    }
  }

  if (semicolon > comma) {
    return ";";
  }
  return ",";
}

function normalizeHeader(header) {
  return String(header || "")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]/g, "");
}

function standardizeRows(rows, headers) {
  const normalizedMap = {};
  headers.forEach((header) => {
    normalizedMap[normalizeHeader(header)] = header;
  });

  const expected = {
    typ: "Typ",
    inserat: "Inserat",
    bruttoeinkuenfte: "Bruttoeinkünfte",
    reinigungsgebuehr: "Reinigungsgebühr",
    servicegebuehr: "Servicegebühr"
  };

  const missing = Object.keys(expected).filter((key) => !normalizedMap[key]);
  if (missing.length) {
    throw new Error(`CSV-Header fehlt: ${missing.map((key) => expected[key]).join(", ")}`);
  }

  return rows.map((row) => ({
    "Typ": row[normalizedMap.typ] || "",
    "Inserat": row[normalizedMap.inserat] || "",
    "Bruttoeinkünfte": row[normalizedMap.bruttoeinkuenfte] || "",
    "Reinigungsgebühr": row[normalizedMap.reinigungsgebuehr] || "",
    "Servicegebühr": row[normalizedMap.servicegebuehr] || ""
  }));
}

function findId(inserat, rules) {
  const text = String(inserat || "").toLowerCase();
  for (const rule of rules) {
    if (!rule || !rule.match) {
      continue;
    }
    const match = String(rule.match).toLowerCase();
    if (match && text.includes(match)) {
      return String(rule.id || "").trim() || "ID-BITTE_ANPASSEN";
    }
  }
  return "ID-BITTE_ANPASSEN";
}

function buildOutput(rows, rules, streets) {
  const groups = new Map();

  rows.forEach((row) => {
    const typ = String(row["Typ"] || "").trim();
    if (!typ || typ === "Payout") {
      return;
    }

    const inserat = row["Inserat"] || "";
    const id = findId(inserat, rules);

    if (!groups.has(id)) {
      groups.set(id, {
        id,
        bruttos: 0,
        reinigung: 0,
        anpassungen: 0,
        servicePositiv: 0
      });
    }

    const entry = groups.get(id);
    const brutto = parseCurrency(row["Bruttoeinkünfte"]);
    const reinigung = parseCurrency(row["Reinigungsgebühr"]);
    const service = parseCurrency(row["Servicegebühr"]);

    if (typ === "Mediations-Anpassung") {
      entry.anpassungen += brutto;
    } else {
      entry.bruttos += brutto;
      entry.reinigung += reinigung;
      entry.servicePositiv += service;
    }
  });

  const output = [];
  const totals = {
    brutto: 0,
    reinigung: 0,
    anpassungen: 0,
    zwischensumme: 0,
    service: 0,
    auszahlung: 0,
    steuer: 0
  };

  groups.forEach((entry) => {
    const zwischensumme = entry.bruttos - entry.reinigung + entry.anpassungen;
    const sp5 = -entry.servicePositiv;
    const sp6 = entry.bruttos + entry.anpassungen + sp5;
    const sp7 = zwischensumme * 0.05;

    totals.brutto += entry.bruttos;
    totals.reinigung += entry.reinigung;
    totals.anpassungen += entry.anpassungen;
    totals.zwischensumme += zwischensumme;
    totals.service += sp5;
    totals.auszahlung += sp6;
    totals.steuer += sp7;

    output.push({
      "Beherbergungsidentifikationsnummer": entry.id,
      "Strasse": streets[entry.id] || "",
      "SP1 Bruttoeinkünfte": entry.bruttos,
      "SP2 Reinigungskosten": entry.reinigung,
      "SP3 Anpassungen": entry.anpassungen,
      "SP4 Zwischensumme (BmGI Beherbergungssteuer)": zwischensumme,
      "SP5 Servicegebühren": sp5,
      "SP6 Auszahlung n. Abzügen SP 1 - SP3- SP5": sp6,
      "SP7 Beherbergungssteuer 5% von SP4": sp7
    });
  });

  output.push({
    "Beherbergungsidentifikationsnummer": "GESAMT",
    "Strasse": "",
    "SP1 Bruttoeinkünfte": totals.brutto,
    "SP2 Reinigungskosten": totals.reinigung,
    "SP3 Anpassungen": totals.anpassungen,
    "SP4 Zwischensumme (BmGI Beherbergungssteuer)": totals.zwischensumme,
    "SP5 Servicegebühren": totals.service,
    "SP6 Auszahlung n. Abzügen SP 1 - SP3- SP5": totals.auszahlung,
    "SP7 Beherbergungssteuer 5% von SP4": totals.steuer
  });

  return output;
}

function formatNumber(value) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "0.00";
  }
  return value.toLocaleString("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function renderTable(rows) {
  if (!rows.length) {
    tableHead.innerHTML = "";
    tableBody.innerHTML = "";
    return;
  }

  const headers = Object.keys(rows[0]);
  tableHead.innerHTML = `<tr>${headers.map((header) => `<th>${header}</th>`).join("")}</tr>`;

  tableBody.innerHTML = rows
    .map((row) => {
      const cells = headers.map((header) => {
        const value = row[header];
        const display = typeof value === "number" ? formatNumber(value) : value;
        return `<td>${display}</td>`;
      });
      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildSpreadsheetXml(rows) {
  if (!rows.length) {
    return "";
  }

  const headers = Object.keys(rows[0]);
  const headerCells = headers
    .map((header) => `<Cell><Data ss:Type="String">${escapeXml(header)}</Data></Cell>`)
    .join("");

  const bodyRows = rows
    .map((row) => {
      const cells = headers.map((header) => {
        const value = row[header];
        if (typeof value === "number" && !Number.isNaN(value)) {
          return `<Cell><Data ss:Type="Number">${value.toFixed(2)}</Data></Cell>`;
        }
        return `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`;
      });
      return `<Row>${cells.join("")}</Row>`;
    })
    .join("");

  return (
    `<?xml version="1.0"?>\n` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"\n` +
    ` xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n` +
    `<Worksheet ss:Name="Auswertung">\n` +
    `<Table>\n` +
    `<Row>${headerCells}</Row>\n` +
    `${bodyRows}\n` +
    `</Table>\n` +
    `</Worksheet>\n` +
    `</Workbook>`
  );
}

function buildXlsx(rows) {
  const sheetXml = buildSheetXml(rows);
  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"\n` +
    ` xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">\n` +
    `<sheets>\n` +
    `<sheet name="Auswertung" sheetId="1" r:id="rId1"/>\n` +
    `</sheets>\n` +
    `</workbook>`;

  const relsXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n` +
    `<Relationship Id="rId1" ` +
    `Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ` +
    `Target="worksheets/sheet1.xml"/>\n` +
    `</Relationships>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n` +
    `<Relationship Id="rId1" ` +
    `Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" ` +
    `Target="xl/workbook.xml"/>\n` +
    `</Relationships>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n` +
    `<Default Extension="xml" ContentType="application/xml"/>\n` +
    `<Override PartName="/xl/workbook.xml" ` +
    `ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>\n` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ` +
    `ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>\n` +
    `</Types>`;

  const files = [
    { name: "[Content_Types].xml", data: contentTypesXml },
    { name: "_rels/.rels", data: rootRelsXml },
    { name: "xl/workbook.xml", data: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", data: relsXml },
    { name: "xl/worksheets/sheet1.xml", data: sheetXml }
  ];

  return makeZip(files);
}

function buildSheetXml(rows) {
  if (!rows.length) {
    return "";
  }

  const headers = Object.keys(rows[0]);
  const allRows = [headers, ...rows.map((row) => headers.map((key) => row[key]))];

  const xmlRows = allRows
    .map((row, rowIndex) => {
      const rowNumber = rowIndex + 1;
      const cells = row
        .map((value, colIndex) => {
          const cellRef = `${columnName(colIndex + 1)}${rowNumber}`;
          if (typeof value === "number" && !Number.isNaN(value)) {
            return `<c r="${cellRef}"><v>${value.toFixed(2)}</v></c>`;
          }
          return (
            `<c r="${cellRef}" t="inlineStr">` +
            `<is><t>${escapeXml(value)}</t></is></c>`
          );
        })
        .join("");
      return `<row r="${rowNumber}">${cells}</row>`;
    })
    .join("");

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">\n` +
    `<sheetData>\n` +
    `${xmlRows}\n` +
    `</sheetData>\n` +
    `</worksheet>`
  );
}

function columnName(index) {
  let name = "";
  let current = index;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    current = Math.floor((current - 1) / 26);
  }
  return name;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  files.forEach((file) => {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = typeof file.data === "string" ? encoder.encode(file.data) : file.data;
    const crc = crc32(dataBytes);
    const localHeader = buildLocalHeader(nameBytes.length, dataBytes.length, crc);
    const localRecord = concatArrays([localHeader, nameBytes, dataBytes]);
    localParts.push(localRecord);

    const centralHeader = buildCentralHeader(
      nameBytes.length,
      dataBytes.length,
      crc,
      offset
    );
    const centralRecord = concatArrays([centralHeader, nameBytes]);
    centralParts.push(centralRecord);

    offset += localRecord.length;
  });

  const centralDir = concatArrays(centralParts);
  const endRecord = buildEndHeader(centralParts.length, centralDir.length, offset);

  return concatArrays([...localParts, centralDir, endRecord]);
}

function buildLocalHeader(nameLength, dataLength, crc) {
  const header = [];
  pushUint32(header, 0x04034b50);
  pushUint16(header, 20);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint32(header, crc);
  pushUint32(header, dataLength);
  pushUint32(header, dataLength);
  pushUint16(header, nameLength);
  pushUint16(header, 0);
  return new Uint8Array(header);
}

function buildCentralHeader(nameLength, dataLength, crc, offset) {
  const header = [];
  pushUint32(header, 0x02014b50);
  pushUint16(header, 20);
  pushUint16(header, 20);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint32(header, crc);
  pushUint32(header, dataLength);
  pushUint32(header, dataLength);
  pushUint16(header, nameLength);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint32(header, 0);
  pushUint32(header, offset);
  return new Uint8Array(header);
}

function buildEndHeader(recordCount, centralSize, centralOffset) {
  const header = [];
  pushUint32(header, 0x06054b50);
  pushUint16(header, 0);
  pushUint16(header, 0);
  pushUint16(header, recordCount);
  pushUint16(header, recordCount);
  pushUint32(header, centralSize);
  pushUint32(header, centralOffset);
  pushUint16(header, 0);
  return new Uint8Array(header);
}

function pushUint16(buffer, value) {
  buffer.push(value & 0xff, (value >> 8) & 0xff);
}

function pushUint32(buffer, value) {
  buffer.push(
    value & 0xff,
    (value >> 8) & 0xff,
    (value >> 16) & 0xff,
    (value >> 24) & 0xff
  );
}

function concatArrays(arrays) {
  const total = arrays.reduce((sum, array) => sum + array.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  arrays.forEach((array) => {
    result.set(array, offset);
    offset += array.length;
  });
  return result;
}

function downloadExcel(rows) {
  const xlsxData = buildXlsx(rows);
  const blob = new Blob([xlsxData], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "airbnb_auswertung.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function clearList(container) {
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }
}

function createRuleRow(rule) {
  const row = document.createElement("div");
  row.className = "list-row";

  const matchInput = document.createElement("input");
  matchInput.type = "text";
  matchInput.placeholder = "Text im Inserat";
  matchInput.value = rule.match || "";

  const idInput = document.createElement("input");
  idInput.type = "text";
  idInput.placeholder = "Beherbergungs-ID";
  idInput.value = rule.id || "";

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.textContent = "Entfernen";
  removeBtn.addEventListener("click", () => {
    row.remove();
  });

  row.appendChild(matchInput);
  row.appendChild(idInput);
  row.appendChild(removeBtn);

  return row;
}

function createStreetRow(entry) {
  const row = document.createElement("div");
  row.className = "list-row";

  const idInput = document.createElement("input");
  idInput.type = "text";
  idInput.placeholder = "Beherbergungs-ID";
  idInput.value = entry.id || "";

  const streetInput = document.createElement("input");
  streetInput.type = "text";
  streetInput.placeholder = "Strasse";
  streetInput.value = entry.street || "";

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.textContent = "Entfernen";
  removeBtn.addEventListener("click", () => {
    row.remove();
  });

  row.appendChild(idInput);
  row.appendChild(streetInput);
  row.appendChild(removeBtn);

  return row;
}

function renderOverlay() {
  clearList(ruleList);
  clearList(streetList);

  state.mappings.rules.forEach((rule) => {
    ruleList.appendChild(createRuleRow(rule));
  });

  const streetEntries = Object.entries(state.mappings.streets).map(([id, street]) => ({
    id,
    street
  }));

  streetEntries.forEach((entry) => {
    streetList.appendChild(createStreetRow(entry));
  });
}

function openOverlay() {
  renderOverlay();
  mappingOverlay.classList.add("show");
  mappingOverlay.setAttribute("aria-hidden", "false");
}

function closeOverlay() {
  mappingOverlay.classList.remove("show");
  mappingOverlay.setAttribute("aria-hidden", "true");
}

function collectOverlayMappings() {
  const rules = [];
  const streets = {};

  Array.from(ruleList.children).forEach((row) => {
    const inputs = row.querySelectorAll("input");
    const match = inputs[0] ? inputs[0].value.trim() : "";
    const id = inputs[1] ? inputs[1].value.trim() : "";
    if (match && id) {
      rules.push({ match, id });
    }
  });

  Array.from(streetList.children).forEach((row) => {
    const inputs = row.querySelectorAll("input");
    const id = inputs[0] ? inputs[0].value.trim() : "";
    const street = inputs[1] ? inputs[1].value.trim() : "";
    if (id) {
      streets[id] = street;
    }
  });

  return { rules, streets };
}

previewBtn.addEventListener("click", () => {
  if (!csvInput.files.length) {
    setStatus("Bitte zuerst eine CSV-Datei auswaehlen.");
    return;
  }

  const file = csvInput.files[0];
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = parseCsv(reader.result);
      const standardized = standardizeRows(parsed.rows, parsed.headers);
      state.rows = standardized;
      state.output = buildOutput(standardized, state.mappings.rules, state.mappings.streets);
      renderTable(state.output);
      downloadBtn.disabled = state.output.length === 0;
      setStatus(`Fertig. ${state.output.length} Zeilen erzeugt.`);
    } catch (error) {
      setStatus(`Fehler beim Verarbeiten: ${error.message}`);
    }
  };
  reader.onerror = () => {
    setStatus("Datei konnte nicht gelesen werden.");
  };

  reader.readAsText(file, "utf-8");
});

downloadBtn.addEventListener("click", () => {
  if (!state.output.length) {
    setStatus("Bitte zuerst eine Vorschau erzeugen.");
    return;
  }
  downloadExcel(state.output);
});

openMappingBtn.addEventListener("click", () => {
  openOverlay();
});

closeOverlayBtn.addEventListener("click", () => {
  closeOverlay();
});

cancelMappingBtn.addEventListener("click", () => {
  closeOverlay();
});

saveMappingBtn.addEventListener("click", () => {
  const updated = collectOverlayMappings();
  if (!updated.rules.length) {
    setStatus("Bitte mindestens eine Regel speichern.");
    return;
  }
  state.mappings = updated;
  saveStoredMappings();
  setStatus("Mapping gespeichert.");
  closeOverlay();
});

addRuleBtn.addEventListener("click", () => {
  ruleList.appendChild(createRuleRow({ match: "", id: "" }));
});

addStreetBtn.addEventListener("click", () => {
  streetList.appendChild(createStreetRow({ id: "", street: "" }));
});

resetMappingBtn.addEventListener("click", () => {
  state.mappings = {
    rules: defaultMappingRules.map((rule) => ({ ...rule })),
    streets: { ...defaultStreetMap }
  };
  saveStoredMappings();
  setStatus("Mapping zurueckgesetzt.");
});

mappingOverlay.addEventListener("click", (event) => {
  if (event.target === mappingOverlay) {
    closeOverlay();
  }
});

loadStoredMappings();
