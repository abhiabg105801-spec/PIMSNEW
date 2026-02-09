// -------------------------------------------------------------
// UNIVERSAL PIMS CONFIG FILE
// -------------------------------------------------------------
const PIMS_CONFIG = {
  // ============================================================
  // 1) PROXIMATE ANALYSIS
  // ============================================================
  proximate: {
    label: "Proximate Analysis",

    topPanel: [
      { key: "sampling_date", label: "Date of Sampling", type: "date" },
      { key: "sampling_time", label: "Time of Sampling", type: "time" },
      { key: "shift", label: "Shift", type: "select", options: ["A", "B", "C"] },
      { key: "analysis_date", label: "Date of Analysis", type: "date" }
    ],

    locationPanel: [
      { key: "plant", label: "Plant", type: "select", options: ["2x125MW", "14MW"] },
      { key: "broad_area", label: "Broad Area", type: "select", options: ["Unit-1", "Unit-2", "14MW"]},
      { key: "main_area", label: "Main Area", type: "text" },
      { key: "main_collection_area", label: "Main Collection Area", type: "text" },
      { key: "exact_area", label: "Exact Collection Area", type: "text" }
    ],

    parameterPanels: [
      {
        title: "Analysis Data",
        fields: [
          { key: "moisture", label: "Total Moisture %", type: "number" },
          { key: "ash", label: "Ash %", type: "number" },
          { key: "vm", label: "Volatile Matter %", type: "number" },
          { key: "fc", label: "Fixed Carbon %", type: "number" },
          { key: "plus_25mm", label: "+25mm Size", type: "number" },
          { key: "gcv", label: "GCV (Kcal/kg)", type: "number" },
          { key: "uhv", label: "UHV (Kcal/kg)", type: "number" },
          { key: "remarks", label: "Remarks", type: "textarea" }
        ]
      }
    ],

    tableColumns: [
      "Plant",
      "Broad Area",
      "Main Area",
      "Exact Area",
      "Shift",
      "Moisture",
      "Ash",
      "VM",
      "FC",
      "GCV"
    ]
  },

  // ============================================================
  // 2) SIEVE ANALYSIS
  // ============================================================
  sieve: {
    label: "Sieve Analysis",

    topPanel: [
      { key: "sampling_date", label: "Date of Sampling", type: "date" },
      { key: "sampling_time", label: "Time of Sampling", type: "time" },
      { key: "shift", label: "Shift", type: "select", options: ["A", "B", "C"] },
      { key: "analysis_date", label: "Date of Analysis", type: "date" }
    ],

    locationPanel: [
      { key: "plant", label: "Plant", type: "select", options: ["2x125MW", "14MW"] },
      { key: "broad_area", label: "Broad Area", type: "select", options: ["Unit-1", "Unit-2", "14MW"]},
      { key: "main_area", label: "Main Area", type: "select", options: ["1A", "1B","1C", "1D","1E", "2A","2B", "2C","2D", "2E"] },
      { key: "main_collection_area", label: "Main Collection Area", type: "text" },
      { key: "exact_area", label: "Sample Point", type: "text" }
    ],

    parameterPanels: [
      {
        title: "Sieve Size Distribution",
        fields: [
          { key: "size < 200", label: "200 Mesh %", type: "number" },
          { key: "size < 100", label: "100 Mesh %", type: "number" },
          { key: "size >50 ", label: ">50 Mesh", type: "number" },
         
          { key: "remarks", label: "Remarks", type: "textarea" }
        ]
      }
    ],

    tableColumns: [
      "Plant",
      "Broad Area",
      "Main Area",
      "Sample Point",
      "Shift",
      "Size <200",
      "Size <100",
      "Size >50",
      
    ]
  },

  // ============================================================
  // 3) COMBUSTIBLE ANALYSIS
  // ============================================================
  combustible: {
    label: "Combustible Analysis",

    topPanel: [
      { key: "sampling_date", label: "Date", type: "date" },
      { key: "sampling_time", label: "Time", type: "time" },
      { key: "shift", label: "Shift", type: "select", options: ["A", "B", "C"] }
    ],

    locationPanel: [
      { key: "plant", label: "Plant", type: "select", options: ["2x125MW", "14MW"] },
      { key: "broad_area", label: "Broad Area", type: "select", options: ["Unit-1", "Unit-2", "14MW"]},
      { key: "main_area", label: "Equipment", type: "text" },
      { key: "exact_area", label: "Hopper / ESP", type: "text" }
    ],

    parameterPanels: [
      {
        title: "Combustible Parameters",
        fields: [
          { key: "bah", label: "Bottom Ash (BAH %)", type: "number" },
          { key: "ah", label: "Ash Handling (AH %)", type: "number" },
          { key: "esp", label: "ESP %", type: "number" },
          { key: "remarks", label: "Remarks", type: "textarea" }
        ]
      }
    ],

    tableColumns: [
      "Plant",
      "Equipment",
      "Shift",
      "BAH%",
      "AH%",
      "ESP%"
    ]
  },

  // ============================================================
  // 4) FLUE GAS ANALYSIS
  // ============================================================
  fluegas: {
    label: "Flue Gas Analysis",

    topPanel: [
      { key: "sampling_date", label: "Date", type: "date" },
      { key: "sampling_time", label: "Time", type: "time" },
      { key: "shift", label: "Shift", type: "select", options: ["A", "B", "C"] }
    ],

    locationPanel: [
      { key: "plant", label: "Plant", type: "select", options: ["2x125MW", "14MW"] },
      { key: "broad_area", label: "Broad Area", type: "select", options: ["Unit-1", "Unit-2", "14MW"]},
      { key: "boiler", label: "Boiler No", type: "text" },
      { key: "sampling_point", label: "Sampling Location", type: "text" }
    ],

    parameterPanels: [
      {
        title: "Flue Gas Parameters",
        fields: [
          { key: "fg_temp", label: "Flue Gas Temp (°C)", type: "number" },
          { key: "o2", label: "O₂ %", type: "number" },
          { key: "co2", label: "CO₂ %", type: "number" },
          { key: "co", label: "CO (ppm)", type: "number" },
          { key: "so2", label: "SO₂ (ppm)", type: "number" },
          { key: "nox", label: "NOx (ppm)", type: "number" },
          { key: "remarks", label: "Remarks", type: "textarea" }
        ]
      }
    ],

    tableColumns: [
      "Plant",
      "Boiler",
      "Shift",
      "Location",
      "FG Temp",
      "O2",
      "CO2",
      "CO",
      "SO2",
      "NOx"
    ]
  },

 
  

  // ============================================================
  // 7) CHEMICAL MATRIX (Condensate / Drum / Feed Water)
  // ============================================================
  chemical_matrix: {
    label: "Chemical Matrix",

    topPanel: [
      { key: "entry_date", label: "Date", type: "date" },
      { key: "entry_time", label: "Time", type: "time" },
      { key: "shift", label: "Shift", type: "select", options: ["A", "B", "C"] }
    ],

    locationPanel: [
      { key: "plant", label: "Plant", type: "select", options: ["2x125MW", "14MW"] },
      { key: "broad_area", label: "Broad Area", type: "select", options: ["Unit-1", "Unit-2", "14MW"]},
    ],

    matrix: {
      locations: ["Condensate","Drum Water", "Feed Water", "Hot Reheated","Saturated","Super Heated"],
      params: [
        { key: "ph", label: "pH" },
        { key: "conductivity", label: "Conductivity (µS/cm)" },
        { key: "N2H4", label: "N2H4 (ppm)" },
        { key: "SiO2", label: "Silica (ppm)" },
        { key: "DO", label: "DO (ppm)" },
        { key: "TDS", label: "TDS (ppm)" },
        { key: "PO4", label: "PO4 (ppm)" },
        { key: "Hardness", label: "Hardness (ppm)" },
        { key: "Fe", label: "Fe (ppm)" },
        { key: "remarks", label: "Remarks", type: "textarea" }
      ]
    },

    parameterPanels: [],

    tableColumns: [
      "Plant",
      "Area",
      "Shift",
      "pH",
      "Conductivity",
      "N2H4",
      "Silica",
      "DO",
      "TDS",
      "PO4",
      "Hardness",
      "Fe"
    ]
  },

  // ============================================================
  // 8) CHEMICAL COOLING TOWER
  // ============================================================
  chemical_coolingtower: {
    label: "Chemical Parameters - Cooling Tower",

    topPanel: [
      { key: "entry_date", label: "Date", type: "date" },
      { key: "entry_time", label: "Time", type: "time" },
      { key: "shift", label: "Shift", type: "select", options: ["A", "B", "C"] }
    ],

    locationPanel: [
      { key: "plant", label: "Plant", type: "select", options: ["2x125MW", "14MW"] },
      { key: "broad_area", label: "Broad Area", type: "select", options: ["Circulating Water", "CT Make Up Water"]},
      
      { key: "collection", label: "Sample Collection Area", type: "text" }
    ],

    parameterPanels: [
      {
        title: "Test Results",
        fields: [
          { key: "temperature", label: "Temperature (°C)", type: "number" },
          { key: "turbidity", label: "Turbidity (NTU)", type: "number" },
          { key: "pH", label: "pH", type: "number" },
          { key: "p_alkanity", label: "P-Alkalinity CaCO3 (ppm)", type: "number" },
          { key: "mo_caco3", label: "MO CaCO3 (ppm)", type: "number" },
          { key: "cah_caco3", label: "CaH CaCO3 (ppm)", type: "number" },
          { key: "mgh_caco3", label: "MgH CaCO3 (ppm)", type: "number" },
          { key: "th_caco3", label: "TH CaCO3 (ppm)", type: "number" },
          { key: "ci_caco3", label: "CI CaCO3 (ppm)", type: "number" },
          { key: "conductivity", label: "Conductivity (µS/cm)", type: "number" },
          { key: "tds", label: "TDS (ppm)", type: "number" },
          { key: "sio2", label: "SiO2 (ppm)", type: "number" },
          { key: "po4", label: "PO4 (ppm)", type: "number" },
          { key: "coc", label: "COC", type: "number" },
          { key: "remarks", label: "Remarks", type: "textarea" }
        ]
      }
    ],

    tableColumns: [
      "Plant",
      "Main Area",
      "Shift",
      "Temp",
      "Turbidity",
      "pH",
      "P-Alk",
      "MO",
      "CaH",
      "MgH",
      "TH",
      "CI",
      "Cond",
      "TDS",
      "SiO2",
      "PO4",
      "COC",
      "Remarks"
    ]
  }

};

export default PIMS_CONFIG;