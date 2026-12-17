const TOLL_RATES = {
  "Car / LMV": 60,
  "2-Wheeler": 30,
  "Commercial / Heavy": 140,
  "Electric Vehicle (EV)": 0,
};

const PARKING_RATES = {
  "Car / LMV": 20,
  "2-Wheeler": 10,
  "Commercial / Heavy": 50,
  "Electric Vehicle (EV)": 10,
};

const LEDGER_KEY = "anpr_parking_log_v1";

// DOM references
const gateModeEl = document.getElementById("gateMode");
const vehicleClassEl = document.getElementById("vehicleClass");
const modeBadgeEl = document.getElementById("modeBadge");
const kpiModeEl = document.getElementById("kpiMode");
const kpiCountEl = document.getElementById("kpiCount");
const kpiRevenueEl = document.getElementById("kpiRevenue");
const kpiConfidenceEl = document.getElementById("kpiConfidence");

const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");

const imageInput = document.getElementById("imageInput");
const dropzone = document.getElementById("dropzone");
const previewWrap = document.getElementById("previewWrap");
const previewImage = document.getElementById("previewImage");
const fileName = document.getElementById("fileName");
const removeImage = document.getElementById("removeImage");
const runButton = document.getElementById("runButton");

const errorBox = document.getElementById("errorBox");
const loadingState = document.getElementById("loadingState");
const resultsSection = document.getElementById("resultsSection");
const plateCountTag = document.getElementById("plateCountTag");

const annotatedImage = document.getElementById("annotatedImage");
const cropImage = document.getElementById("cropImage");
const enhancedImage = document.getElementById("enhancedImage");
const segmentedImage = document.getElementById("segmentedImage");

const hsrpPlate = document.getElementById("hsrpPlate");
const hsrpText = document.getElementById("hsrpText");
const verifiedInput = document.getElementById("verifiedInput");
const resConfidence = document.getElementById("resConfidence");
const resTariff = document.getElementById("resTariff");

const authorizeBtn = document.getElementById("authorizeBtn");
const downloadJsonBtn = document.getElementById("downloadJsonBtn");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const clearLogBtn = document.getElementById("clearLogBtn");
const ledgerBody = document.getElementById("ledgerBody");

let selectedFile = null;
let latestResult = null;
let currentConfidence = 0;
let ledger = JSON.parse(localStorage.getItem(LEDGER_KEY) || "[]");

function calculateFee() {
  const mode = gateModeEl.value;
  const vClass = vehicleClassEl.value;
  if (mode === "Toll Booth") return TOLL_RATES[vClass] ?? 0;
  if (mode === "Parking Exit") return PARKING_RATES[vClass] ?? 0;
  return 0;
}

function updateModeUI() {
  const mode = gateModeEl.value;
  const vClass = vehicleClassEl.value;
  kpiModeEl.textContent = mode;
  modeBadgeEl.textContent = `SYSTEM READY | ${mode.toUpperCase()}`;
  resTariff.textContent = `₹ ${calculateFee()}`;

  hsrpPlate.classList.remove("commercial", "ev");
  if (vClass === "Commercial / Heavy") hsrpPlate.classList.add("commercial");
  if (vClass === "Electric Vehicle (EV)") hsrpPlate.classList.add("ev");
}

function updateLedgerUI() {
  if (!ledger.length) {
    ledgerBody.innerHTML = '<tr class="empty-row"><td colspan="6">No authorized transactions yet.</td></tr>';
  } else {
    ledgerBody.innerHTML = ledger
      .slice()
      .reverse()
      .map(
        (row) => `
        <tr>
          <td><strong>${escapeHtml(row.plate)}</strong></td>
          <td>${escapeHtml(row.vehicleClass)}</td>
          <td>${escapeHtml(row.mode)}</td>
          <td>${escapeHtml(row.timestamp)}</td>
          <td>₹ ${row.fee}</td>
          <td>${Number(row.confidence).toFixed(2)}%</td>
        </tr>`
      )
      .join("");
  }

  const totalVehicles = ledger.length;
  const totalRevenue = ledger.reduce((sum, r) => sum + Number(r.fee || 0), 0);
  const avgConf = totalVehicles
    ? ledger.reduce((sum, r) => sum + Number(r.confidence || 0), 0) / totalVehicles
    : 0;

  kpiCountEl.textContent = totalVehicles;
  kpiRevenueEl.textContent = `₹ ${totalRevenue}`;
  kpiConfidenceEl.textContent = `${avgConf.toFixed(1)}%`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function checkHealth() {
  try {
    const response = await fetch("/api/health");
    const data = await response.json();
    if (response.ok && data.python?.status === "ok") {
      statusDot.classList.add("online");
      statusText.textContent = "SERVICES ONLINE";
    } else {
      statusText.textContent = "PYTHON SERVICE OFFLINE";
    }
  } catch {
    statusText.textContent = "SERVER NOT AVAILABLE";
  }
}

function setFile(file) {
  if (!file) return;
  if (!["image/jpeg", "image/png"].includes(file.type)) {
    showError("Please choose a JPG or PNG image.");
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showError("Image is larger than 10 MB. Please choose a smaller image.");
    return;
  }
  selectedFile = file;
  latestResult = null;
  previewImage.src = URL.createObjectURL(file);
  fileName.textContent = file.name;
  dropzone.classList.add("hidden");
  previewWrap.classList.remove("hidden");
  runButton.disabled = false;
  errorBox.classList.add("hidden");
  resultsSection.classList.add("hidden");
}

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.remove("hidden");
  loadingState.classList.add("hidden");
  resultsSection.classList.add("hidden");
}

function formatTimestamp(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// Event Listeners
gateModeEl.addEventListener("change", updateModeUI);
vehicleClassEl.addEventListener("change", updateModeUI);

verifiedInput.addEventListener("input", () => {
  const clean = verifiedInput.value.toUpperCase();
  verifiedInput.value = clean;
  hsrpText.textContent = clean || "UNREADABLE";
});

imageInput.addEventListener("change", () => setFile(imageInput.files[0]));
removeImage.addEventListener("click", () => {
  selectedFile = null;
  imageInput.value = "";
  previewWrap.classList.add("hidden");
  dropzone.classList.remove("hidden");
  runButton.disabled = true;
  errorBox.classList.add("hidden");
  resultsSection.classList.add("hidden");
});

["dragenter", "dragover"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  })
);
["dragleave", "drop"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
  })
);
dropzone.addEventListener("drop", (e) => setFile(e.dataTransfer.files[0]));

runButton.addEventListener("click", async () => {
  if (!selectedFile) return;
  errorBox.classList.add("hidden");
  resultsSection.classList.add("hidden");
  loadingState.classList.remove("hidden");
  runButton.disabled = true;

  const body = new FormData();
  body.append("image", selectedFile);

  try {
    const response = await fetch("/api/recognize", { method: "POST", body });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail ? `${data.error} ${data.detail}` : data.error || "Recognition failed.");
    }
    latestResult = data;
    renderResults(data);
  } catch (err) {
    showError(err.message || "Something went wrong while contacting the server.");
  } finally {
    runButton.disabled = false;
  }
});

function renderResults(data) {
  loadingState.classList.add("hidden");
  resultsSection.classList.remove("hidden");

  const plates = data.plates || [];
  plateCountTag.textContent = `${plates.length} PLATE(S)`;
  annotatedImage.src = `data:image/jpeg;base64,${data.annotated_image}`;

  if (!plates.length) {
    cropImage.removeAttribute("src");
    enhancedImage.removeAttribute("src");
    segmentedImage.removeAttribute("src");
    hsrpText.textContent = "UNREADABLE";
    verifiedInput.value = "";
    currentConfidence = 0;
    resConfidence.textContent = "0.00%";
    resTariff.textContent = `₹ ${calculateFee()}`;
    return;
  }

  const primary = plates[0];
  cropImage.src = `data:image/jpeg;base64,${primary.crop_image}`;
  enhancedImage.src = `data:image/jpeg;base64,${primary.enhanced_image}`;
  segmentedImage.src = `data:image/jpeg;base64,${primary.segmented_image || primary.enhanced_image}`;

  const text = (primary.text || "UNREADABLE").toUpperCase();
  currentConfidence = (primary.ocr_confidence || 0) * 100;

  hsrpText.textContent = text;
  verifiedInput.value = text === "UNREADABLE" ? "" : text;
  resConfidence.textContent = `${currentConfidence.toFixed(2)}%`;
  resTariff.textContent = `₹ ${calculateFee()}`;
}

authorizeBtn.addEventListener("click", () => {
  const plate = verifiedInput.value.trim().toUpperCase();
  if (!plate) {
    showError("Please enter a valid registration number before authorizing.");
    return;
  }
  const entry = {
    plate,
    vehicleClass: vehicleClassEl.value,
    mode: gateModeEl.value,
    timestamp: formatTimestamp(new Date()),
    fee: calculateFee(),
    confidence: Number(currentConfidence.toFixed(2)),
  };
  ledger.push(entry);
  localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger));
  updateLedgerUI();
  errorBox.classList.add("hidden");
});

downloadJsonBtn.addEventListener("click", () => {
  if (!latestResult) return;
  const clean = {
    total_plates: latestResult.plates.length,
    plates: latestResult.plates.map(({ text, detection_confidence, ocr_confidence }) => ({
      text,
      detection_confidence,
      ocr_confidence,
    })),
  };
  const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "anpr_results.json";
  a.click();
  URL.revokeObjectURL(url);
});

exportCsvBtn.addEventListener("click", () => {
  const header = "Plate Number,Vehicle Class,Mode,Timestamp,Fee (INR),Confidence (%)\n";
  const rows = ledger
    .map(
      (r) =>
        `"${r.plate}","${r.vehicleClass}","${r.mode}","${r.timestamp}",${r.fee},${r.confidence}`
    )
    .join("\n");
  const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "parking_log.csv";
  a.click();
  URL.revokeObjectURL(url);
});

clearLogBtn.addEventListener("click", () => {
  if (!ledger.length) return;
  ledger = [];
  localStorage.removeItem(LEDGER_KEY);
  updateLedgerUI();
});

// Initialize
updateModeUI();
updateLedgerUI();
checkHealth();