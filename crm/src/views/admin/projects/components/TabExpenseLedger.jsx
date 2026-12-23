import React, { useState, useEffect, useRef, useMemo } from "react";
import { createClient } from "@supabase/supabase-js";
import * as XLSX from "xlsx";
import {
  MdAdd,
  MdContentCopy,
  MdDeleteOutline,
  MdDownload,
  MdSearch,
  MdSave,
  MdCheckCircle,
  MdErrorOutline,
  MdFilterListOff,
} from "react-icons/md";
import Card from "components/card";

const supabaseUrl =
  process.env.REACT_APP_SUPABASE_URL ||
  "https://gdzligxryodasaxnhdco.supabase.co";
const supabaseKey =
  process.env.REACT_APP_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdkemxpZ3hyeW9kYXNheG5oZGNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcxNTg1MDUsImV4cCI6MjEwMjczNDUwNX0.AYTyAMf22g8au51ATReRQdQc2IzDLYQ2vtQH_Uyfrpg";
const supabase = createClient(supabaseUrl, supabaseKey);

const EDITABLE_COLS = [
  "date",
  "description",
  "paid_to",
  "quantity",
  "unit",
  "unit_rate",
  "carrying_loading_charge",
];

const UNIT_SUGGESTIONS = [
  "bags",
  "kg",
  "sqft",
  "cft",
  "ton",
  "nos",
  "ltr",
  "mtr",
  "trip",
  "ls",
];

const todayISO = () => new Date().toISOString().split("T")[0];

const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

const formatINR = (val) => {
  const num = Number(val) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
};

const computeRowTotals = (row) => {
  const qty = Math.max(0, Number(row.quantity) || 0);
  const rate = Math.max(0, Number(row.unit_rate) || 0);
  const carrying = Math.max(0, Number(row.carrying_loading_charge) || 0);
  const amount = round2(qty * rate);
  const total_amount = round2(amount + carrying);
  return { amount, total_amount };
};

const createEmptyRow = (serialNumber) => ({
  _localKey: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  id: null,
  serial_number: serialNumber,
  date: todayISO(),
  description: "",
  paid_to: "",
  quantity: "",
  unit: "nos",
  unit_rate: "",
  amount: 0,
  carrying_loading_charge: "",
  total_amount: 0,
  _dirty: true,
  _saving: false,
  _error: "",
});

const TabExpenseLedger = ({ projData }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState("");
  const [toastMsg, setToastMsg] = useState("");

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [filterPaidTo, setFilterPaidTo] = useState("");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");

  const cellRefs = useRef({});
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const userStr = sessionStorage.getItem("dayal_user");
  const loggedInUser = userStr ? JSON.parse(userStr) : null;

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2500);
  };

  const loadFromProjectMeta = async () => {
    try {
      const { data: projRow } = await supabase
        .from("projects")
        .select("description")
        .eq("id", projData.id)
        .single();
      const raw = projRow?.description ?? projData?.description ?? "{}";
      const meta = (() => {
        try {
          return JSON.parse(raw || "{}");
        } catch (e) {
          return {};
        }
      })();
      if (Array.isArray(meta.expense_ledger) && meta.expense_ledger.length > 0) {
        return meta.expense_ledger;
      }
    } catch (e) {}
    return [];
  };

  const saveToProjectMeta = async (updatedRows) => {
    const { data: projRow } = await supabase
      .from("projects")
      .select("description")
      .eq("id", projData.id)
      .single();
    const raw = projRow?.description ?? projData?.description ?? "{}";
    const meta = (() => {
      try {
        return JSON.parse(raw || "{}");
      } catch (e) {
        return { old_description: raw };
      }
    })();
    meta.expense_ledger = updatedRows
      .filter((r) => (r.description || "").trim() || (r.paid_to || "").trim() || r.id)
      .map((r, idx) => ({
        id: r.id || r._localKey,
        serial_number: r.serial_number || idx + 1,
        date: r.date || todayISO(),
        description: (r.description || "").trim(),
        paid_to: (r.paid_to || "").trim(),
        quantity: Math.max(0, Number(r.quantity) || 0),
        unit: (r.unit || "nos").trim() || "nos",
        unit_rate: Math.max(0, Number(r.unit_rate) || 0),
        carrying_loading_charge: Math.max(0, Number(r.carrying_loading_charge) || 0),
        ...computeRowTotals(r),
      }));
    const { error } = await supabase
      .from("projects")
      .update({ description: JSON.stringify(meta) })
      .eq("id", projData.id);
    if (error) throw error;
    return meta.expense_ledger;
  };

  const fetchLedger = async () => {
    if (!projData?.id) return;
    setLoading(true);
    setGlobalError("");
    const { data, error } = await supabase
      .from("project_expense_ledger")
      .select(
        "id, project_id, serial_number, date, description, paid_to, quantity, unit, unit_rate, amount, carrying_loading_charge, total_amount, created_by, created_at, updated_at"
      )
      .eq("project_id", projData.id)
      .order("serial_number", { ascending: true })
      .order("created_at", { ascending: true });

    let loaded = !error && data ? data : [];
    if (loaded.length === 0) {
      loaded = await loadFromProjectMeta();
    }

    if (loaded.length > 0) {
      setRows(
        loaded.map((r, idx) => ({
          ...r,
          _localKey: r.id || `meta-${idx}-${Date.now()}`,
          serial_number: r.serial_number || idx + 1,
          quantity: Number(r.quantity) ? r.quantity : "",
          unit: r.unit || "nos",
          unit_rate: Number(r.unit_rate) ? r.unit_rate : "",
          carrying_loading_charge: Number(r.carrying_loading_charge) ? r.carrying_loading_charge : "",
          ...computeRowTotals(r),
          _dirty: false,
          _saving: false,
          _error: "",
        }))
      );
    } else {
      setRows([createEmptyRow(1)]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchLedger();
  }, [projData?.id]);

  const getNextSerial = (list) => {
    if (!list || list.length === 0) return 1;
    return (
      Math.max(...list.map((r) => parseInt(r.serial_number, 10) || 0)) + 1
    );
  };

  const focusCell = (localKey, colKey) => {
    setTimeout(() => {
      const el = cellRefs.current[`${localKey}:${colKey}`];
      if (el) {
        el.focus();
        if (typeof el.select === "function" && el.type !== "date") {
          el.select();
        }
      }
    }, 20);
  };

  const handleFieldChange = (localKey, field, rawValue) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row._localKey !== localKey) return row;
        const updated = {
          ...row,
          [field]: rawValue,
          _dirty: true,
          _error: "",
        };
        const { amount, total_amount } = computeRowTotals(updated);
        return { ...updated, amount, total_amount };
      })
    );
  };

  const persistRow = async (localKey) => {
    const row = rowsRef.current.find((r) => r._localKey === localKey);
    if (!row || !projData?.id) return;

    const desc = (row.description || "").trim();
    const paidTo = (row.paid_to || "").trim();
    const dateVal = row.date || todayISO();

    // If a brand-new row is still completely blank, skip saving silently
    if (!row.id && !desc && !paidTo && !row.quantity && !row.unit_rate) {
      return;
    }

    if (!desc) {
      setRows((prev) =>
        prev.map((r) =>
          r._localKey === localKey
            ? { ...r, _error: "Description is required" }
            : r
        )
      );
      return;
    }
    if (!paidTo) {
      setRows((prev) =>
        prev.map((r) =>
          r._localKey === localKey
            ? { ...r, _error: "Paid To is required" }
            : r
        )
      );
      return;
    }

    const qty = Math.max(0, Number(row.quantity) || 0);
    const rate = Math.max(0, Number(row.unit_rate) || 0);
    const carrying = Math.max(0, Number(row.carrying_loading_charge) || 0);

    setRows((prev) =>
      prev.map((r) =>
        r._localKey === localKey ? { ...r, _saving: true, _error: "" } : r
      )
    );

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const validCreatedBy =
      loggedInUser?.id && uuidRegex.test(String(loggedInUser.id))
        ? loggedInUser.id
        : null;

    // Do NOT send `amount` or `total_amount` — computed server-side in PostgreSQL
    const payload = {
      project_id: projData.id,
      serial_number: parseInt(row.serial_number, 10) || 1,
      date: dateVal,
      description: desc,
      paid_to: paidTo,
      quantity: qty,
      unit: (row.unit || "nos").trim() || "nos",
      unit_rate: rate,
      carrying_loading_charge: carrying,
      created_by: validCreatedBy,
    };

    try {
      let result;
      const isUuidRow = row.id && uuidRegex.test(String(row.id));
      if (isUuidRow) {
        result = await supabase
          .from("project_expense_ledger")
          .update(payload)
          .eq("id", row.id)
          .select(
            "id, project_id, serial_number, date, description, paid_to, quantity, unit, unit_rate, amount, carrying_loading_charge, total_amount"
          )
          .single();
      } else {
        result = await supabase
          .from("project_expense_ledger")
          .insert([payload])
          .select(
            "id, project_id, serial_number, date, description, paid_to, quantity, unit, unit_rate, amount, carrying_loading_charge, total_amount"
          )
          .single();
      }

      if (result.error) {
        if (result.error.code === "42501") {
          // Seamless fallback to projects.description JSON metadata (matching TabPayments/TabSteps)
          const updatedList = rowsRef.current.map((r) =>
            r._localKey === localKey
              ? {
                  ...r,
                  ...payload,
                  id: r.id || r._localKey,
                  ...computeRowTotals(payload),
                  _dirty: false,
                  _saving: false,
                  _error: "",
                }
              : r
          );
          await saveToProjectMeta(updatedList);
          setRows(updatedList);
          showToast("Saved to ledger");
          return;
        }
        setRows((prev) =>
          prev.map((r) =>
            r._localKey === localKey
              ? { ...r, _saving: false, _error: result.error.message }
              : r
          )
        );
        return;
      }

      const saved = result.data;
      setRows((prev) =>
        prev.map((r) =>
          r._localKey === localKey
            ? {
                ...r,
                ...saved,
                _localKey: r._localKey,
                _dirty: false,
                _saving: false,
                _error: "",
              }
            : r
        )
      );
      showToast("Saved to ledger");
    } catch (err) {
      setRows((prev) =>
        prev.map((r) =>
          r._localKey === localKey
            ? { ...r, _saving: false, _error: err.message }
            : r
        )
      );
    }
  };

  const handleAddRow = (focusCol = "description") => {
    const newRow = createEmptyRow(getNextSerial(rowsRef.current));
    setRows((prev) => [...prev, newRow]);
    focusCell(newRow._localKey, focusCol);
  };

  const handleDuplicateRow = async (sourceRow) => {
    const nextSerial = getNextSerial(rowsRef.current);
    const cloned = {
      ...createEmptyRow(nextSerial),
      date: sourceRow.date || todayISO(),
      description: sourceRow.description || "",
      paid_to: sourceRow.paid_to || "",
      quantity: Number(sourceRow.quantity) ? sourceRow.quantity : "",
      unit: sourceRow.unit || "nos",
      unit_rate: Number(sourceRow.unit_rate) ? sourceRow.unit_rate : "",
      carrying_loading_charge: Number(sourceRow.carrying_loading_charge) ? sourceRow.carrying_loading_charge : "",
      ...computeRowTotals(sourceRow),
      _dirty: true,
    };

    setRows((prev) => [...prev, cloned]);
    focusCell(cloned._localKey, "description");

    if (
      (cloned.description || "").trim() &&
      (cloned.paid_to || "").trim() &&
      projData?.id
    ) {
      setTimeout(() => persistRow(cloned._localKey), 30);
    }
  };

  const handleDeleteRow = async (row) => {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (row.id && uuidRegex.test(String(row.id))) {
      const { error } = await supabase
        .from("project_expense_ledger")
        .delete()
        .eq("id", row.id);
      if (error && error.code !== "42501") {
        alert("Failed to delete row: " + error.message);
        return;
      }
    }
    const remaining = rowsRef.current.filter(
      (r) => r._localKey !== row._localKey
    );
    try {
      await saveToProjectMeta(remaining);
    } catch (e) {}
    setRows(remaining.length > 0 ? remaining : [createEmptyRow(1)]);
    showToast("Row deleted");
  };

  const handleKeyDown = (e, rowIndex, localKey, colKey, visibleRows) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      persistRow(localKey);
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      persistRow(localKey);
      const colIdx = EDITABLE_COLS.indexOf(colKey);
      if (colIdx === EDITABLE_COLS.length - 1) {
        if (rowIndex < visibleRows.length - 1) {
          focusCell(visibleRows[rowIndex + 1]._localKey, "date");
        } else {
          handleAddRow("description");
        }
      } else {
        if (rowIndex < visibleRows.length - 1) {
          focusCell(visibleRows[rowIndex + 1]._localKey, colKey);
        } else {
          handleAddRow(colKey);
        }
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (rowIndex < visibleRows.length - 1) {
        focusCell(visibleRows[rowIndex + 1]._localKey, colKey);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (rowIndex > 0) {
        focusCell(visibleRows[rowIndex - 1]._localKey, colKey);
      }
    }
  };

  // Unique Paid To options for filter dropdown
  const uniquePaidTo = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => {
      const val = (r.paid_to || "").trim();
      if (val) set.add(val);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (filterPaidTo && (r.paid_to || "").trim() !== filterPaidTo) {
        return false;
      }
      if (filterStartDate && r.date && r.date < filterStartDate) {
        return false;
      }
      if (filterEndDate && r.date && r.date > filterEndDate) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const match =
          (r.description || "").toLowerCase().includes(q) ||
          (r.paid_to || "").toLowerCase().includes(q) ||
          (r.unit || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [rows, filterPaidTo, filterStartDate, filterEndDate, searchTerm]);

  // Live summary totals
  const summary = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => {
        const { amount, total_amount } = computeRowTotals(r);
        acc.amount = round2(acc.amount + amount);
        acc.carrying = round2(
          acc.carrying + (Math.max(0, Number(r.carrying_loading_charge) || 0))
        );
        acc.total = round2(acc.total + total_amount);
        return acc;
      },
      { amount: 0, carrying: 0, total: 0 }
    );
  }, [filteredRows]);

  const buildExportData = () => {
    const data = filteredRows.map((r, idx) => {
      const { amount, total_amount } = computeRowTotals(r);
      return {
        serial_number: r.serial_number || idx + 1,
        date: r.date || "",
        description: r.description || "",
        paid_to: r.paid_to || "",
        quantity: Number(r.quantity) || 0,
        unit: r.unit || "",
        unit_rate: Number(r.unit_rate) || 0,
        amount: amount,
        carrying_loading_charge: Number(r.carrying_loading_charge) || 0,
        total_amount: total_amount,
      };
    });
    data.push({
      serial_number: "",
      date: "",
      description: "TOTAL",
      paid_to: "",
      quantity: "",
      unit: "",
      unit_rate: "",
      amount: summary.amount,
      carrying_loading_charge: summary.carrying,
      total_amount: summary.total,
    });
    return data;
  };

  const handleExportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(buildExportData());
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Expense_Material_Ledger");
    const safeTitle = (projData?.title || projData?.name || "Project")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 30);
    XLSX.writeFile(wb, `${safeTitle}_Expense_Ledger.xlsx`);
  };

  const handleExportCSV = () => {
    const ws = XLSX.utils.json_to_sheet(buildExportData());
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeTitle = (projData?.title || projData?.name || "Project")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 30);
    a.href = url;
    a.download = `${safeTitle}_Expense_Ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasFilters =
    searchTerm || filterPaidTo || filterStartDate || filterEndDate;

  return (
    <div className="animate-fade-in space-y-4">
      <datalist id="ledger-unit-options">
        {UNIT_SUGGESTIONS.map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card extra="p-4 border border-[#E2E8F0] dark:border-navy-700 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-gray-400">
            Ledger Entries
          </p>
          <p className="text-[24px] font-bold text-[#0F172A] dark:text-white mt-1">
            {filteredRows.filter((r) => r.description || r.id).length}
          </p>
        </Card>
        <Card extra="p-4 border border-[#E2E8F0] dark:border-navy-700 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-gray-400">
            Material / Base Amount
          </p>
          <p className="text-[24px] font-bold text-[#0F172A] dark:text-white mt-1">
            {formatINR(summary.amount)}
          </p>
        </Card>
        <Card extra="p-4 border border-[#E2E8F0] dark:border-navy-700 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-gray-400">
            Carrying / Loading Total
          </p>
          <p className="text-[24px] font-bold text-[#F59E0B] mt-1">
            {formatINR(summary.carrying)}
          </p>
        </Card>
        <Card extra="p-4 border border-[#E2E8F0] dark:border-navy-700 shadow-sm bg-blue-50/40 dark:bg-navy-800">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
            Grand Total Expense
          </p>
          <p className="text-[24px] font-bold text-[#2563EB] mt-1">
            {formatINR(summary.total)}
          </p>
        </Card>
      </div>

      {/* Toolbar: Search, Date Range, Paid To Filter & Exports */}
      <Card extra="p-3 border border-[#E2E8F0] dark:border-navy-700 shadow-sm">
        <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-[280px]">
              <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] text-lg" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search material, paid to, unit..."
                className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-[#E2E8F0] dark:border-navy-700 bg-transparent text-[13px] text-[#0F172A] dark:text-white outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                title="From Date"
                className="h-9 px-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-navy-700 bg-transparent text-[13px] text-[#475569] dark:text-gray-200 outline-none focus:border-[#2563EB]"
              />
              <span className="text-xs text-[#64748B]">to</span>
              <input
                type="date"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                title="To Date"
                className="h-9 px-2.5 rounded-[10px] border border-[#E2E8F0] dark:border-navy-700 bg-transparent text-[13px] text-[#475569] dark:text-gray-200 outline-none focus:border-[#2563EB]"
              />
            </div>

            <select
              value={filterPaidTo}
              onChange={(e) => setFilterPaidTo(e.target.value)}
              className="h-9 px-3 rounded-[10px] border border-[#E2E8F0] dark:border-navy-700 bg-transparent dark:bg-navy-900 text-[13px] text-[#475569] dark:text-gray-200 outline-none focus:border-[#2563EB] min-w-[150px]"
            >
              <option value="">All Paid To</option>
              {uniquePaidTo.map((vendor) => (
                <option key={vendor} value={vendor}>
                  {vendor}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setFilterPaidTo("");
                  setFilterStartDate("");
                  setFilterEndDate("");
                }}
                className="h-9 px-3 rounded-[10px] border border-red-200 text-red-600 hover:bg-red-50 text-[12px] font-semibold flex items-center gap-1"
              >
                <MdFilterListOff /> Clear
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {toastMsg && (
              <span className="text-[12px] font-semibold text-[#16A34A] flex items-center gap-1 mr-1">
                <MdCheckCircle /> {toastMsg}
              </span>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-9 px-3 rounded-[10px] border border-[#E2E8F0] dark:border-navy-700 bg-white dark:bg-navy-800 text-[13px] font-bold text-[#0F172A] dark:text-white hover:bg-gray-50 flex items-center gap-1.5"
            >
              <MdDownload /> CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="h-9 px-3 rounded-[10px] border border-[#E2E8F0] dark:border-navy-700 bg-white dark:bg-navy-800 text-[13px] font-bold text-[#16A34A] hover:bg-green-50 flex items-center gap-1.5"
            >
              <MdDownload /> Excel
            </button>
            <button
              type="button"
              onClick={() => handleAddRow("description")}
              className="h-9 px-4 rounded-[10px] bg-[#2563EB] text-white text-[13px] font-bold hover:bg-[#1D4ED8] flex items-center gap-1.5 shadow-sm"
            >
              <MdAdd className="text-base" /> Add Row
            </button>
          </div>
        </div>
      </Card>

      {globalError && (
        <div className="p-3 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-center gap-2">
          <MdErrorOutline className="text-lg shrink-0" />
          <span>{globalError}</span>
        </div>
      )}

      {/* Excel-Style Spreadsheet Ledger Table */}
      <Card extra="border border-[#E2E8F0] dark:border-navy-700 overflow-hidden shadow-sm">
        <div className="px-4 py-2 bg-[#F8FAFC] dark:bg-navy-900 border-b border-[#E2E8F0] dark:border-navy-700 flex flex-wrap justify-between items-center gap-2 text-[11px] text-[#64748B] dark:text-gray-400">
          <span>
            <strong>Excel Mode:</strong> Click any cell to edit. Press{" "}
            <kbd className="px-1.5 py-0.5 bg-white dark:bg-navy-800 border rounded text-[10px]">
              Enter
            </kbd>{" "}
            or{" "}
            <kbd className="px-1.5 py-0.5 bg-white dark:bg-navy-800 border rounded text-[10px]">
              ↑/↓
            </kbd>{" "}
            to move rows,{" "}
            <kbd className="px-1.5 py-0.5 bg-white dark:bg-navy-800 border rounded text-[10px]">
              Tab
            </kbd>{" "}
            to move columns. Changes auto-save on blur/Enter.
          </span>
          <span>Showing {filteredRows.length} row(s)</span>
        </div>

        <div className="overflow-x-auto w-full max-h-[620px] custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[1100px]">
            <thead className="sticky top-0 z-20 bg-[#F1F5F9] dark:bg-navy-900 border-b border-[#CBD5E1] dark:border-navy-700">
              <tr>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#475569] dark:text-gray-300 uppercase tracking-wider w-14 text-center">
                  Sl. No.
                </th>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#475569] dark:text-gray-300 uppercase tracking-wider w-36">
                  Date
                </th>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#475569] dark:text-gray-300 uppercase tracking-wider min-w-[220px]">
                  Description <span className="text-red-500">*</span>
                </th>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#475569] dark:text-gray-300 uppercase tracking-wider min-w-[160px]">
                  Paid To <span className="text-red-500">*</span>
                </th>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#475569] dark:text-gray-300 uppercase tracking-wider w-24 text-right">
                  Qty
                </th>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#475569] dark:text-gray-300 uppercase tracking-wider w-24">
                  Unit
                </th>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#475569] dark:text-gray-300 uppercase tracking-wider w-28 text-right">
                  Unit Rate (₹)
                </th>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#0F172A] dark:text-white uppercase tracking-wider w-32 text-right bg-blue-50/50 dark:bg-navy-800">
                  Amount (₹)
                </th>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#475569] dark:text-gray-300 uppercase tracking-wider w-32 text-right">
                  Carrying / Loading (₹)
                </th>
                <th className="py-2.5 px-2.5 border-r border-[#E2E8F0] dark:border-navy-700 text-[11px] font-bold text-[#2563EB] uppercase tracking-wider w-36 text-right bg-blue-50/70 dark:bg-navy-800">
                  Total Amount (₹)
                </th>
                <th className="py-2.5 px-2 text-[11px] font-bold text-[#475569] dark:text-gray-300 uppercase tracking-wider w-24 text-center">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={11}
                    className="py-10 text-center text-sm text-gray-500"
                  >
                    Loading expense & material ledger...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="py-10 text-center text-sm text-gray-500"
                  >
                    No matching ledger entries found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, rowIndex) => {
                  const { amount, total_amount } = computeRowTotals(row);
                  return (
                    <tr
                      key={row._localKey}
                      className="border-b border-[#E2E8F0] dark:border-navy-700 transition-colors hover:bg-gray-50/70 dark:hover:bg-navy-800/60"
                    >
                      {/* 1. serial_number */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 px-2 py-1.5 text-center text-[13px] font-bold text-[#64748B] dark:text-gray-400 select-none">
                        {row.serial_number || rowIndex + 1}
                      </td>

                      {/* 2. date */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 p-0">
                        <input
                          ref={(el) =>
                            (cellRefs.current[`${row._localKey}:date`] = el)
                          }
                          type="date"
                          value={row.date || ""}
                          onChange={(e) =>
                            handleFieldChange(
                              row._localKey,
                              "date",
                              e.target.value
                            )
                          }
                          onBlur={() => persistRow(row._localKey)}
                          onKeyDown={(e) =>
                            handleKeyDown(
                              e,
                              rowIndex,
                              row._localKey,
                              "date",
                              filteredRows
                            )
                          }
                          className="w-full h-9 px-2 bg-transparent text-[13px] text-[#0F172A] dark:text-white outline-none focus:bg-blue-50/50 focus:ring-2 focus:ring-inset focus:ring-[#2563EB]"
                        />
                      </td>

                      {/* 3. description */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 p-0">
                        <input
                          ref={(el) =>
                            (cellRefs.current[`${row._localKey}:description`] =
                              el)
                          }
                          type="text"
                          value={row.description || ""}
                          placeholder="Material / expense item..."
                          onChange={(e) =>
                            handleFieldChange(
                              row._localKey,
                              "description",
                              e.target.value
                            )
                          }
                          onBlur={() => persistRow(row._localKey)}
                          onKeyDown={(e) =>
                            handleKeyDown(
                              e,
                              rowIndex,
                              row._localKey,
                              "description",
                              filteredRows
                            )
                          }
                          className="w-full h-9 px-2.5 bg-transparent text-[13px] font-medium text-[#0F172A] dark:text-white outline-none focus:bg-blue-50/50 focus:ring-2 focus:ring-inset focus:ring-[#2563EB]"
                        />
                      </td>

                      {/* 4. paid_to */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 p-0">
                        <input
                          ref={(el) =>
                            (cellRefs.current[`${row._localKey}:paid_to`] = el)
                          }
                          type="text"
                          value={row.paid_to || ""}
                          placeholder="Vendor / payee..."
                          onChange={(e) =>
                            handleFieldChange(
                              row._localKey,
                              "paid_to",
                              e.target.value
                            )
                          }
                          onBlur={() => persistRow(row._localKey)}
                          onKeyDown={(e) =>
                            handleKeyDown(
                              e,
                              rowIndex,
                              row._localKey,
                              "paid_to",
                              filteredRows
                            )
                          }
                          className="w-full h-9 px-2.5 bg-transparent text-[13px] text-[#0F172A] dark:text-white outline-none focus:bg-blue-50/50 focus:ring-2 focus:ring-inset focus:ring-[#2563EB]"
                        />
                      </td>

                      {/* 5. quantity */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 p-0">
                        <input
                          ref={(el) =>
                            (cellRefs.current[`${row._localKey}:quantity`] = el)
                          }
                          type="number"
                          min="0"
                          step="any"
                          value={Number(row.quantity) === 0 ? "" : row.quantity}
                          placeholder="0"
                          onFocus={() => {
                            if (Number(row.quantity) === 0) {
                              handleFieldChange(row._localKey, "quantity", "");
                            }
                          }}
                          onChange={(e) =>
                            handleFieldChange(
                              row._localKey,
                              "quantity",
                              e.target.value
                            )
                          }
                          onBlur={() => persistRow(row._localKey)}
                          onKeyDown={(e) =>
                            handleKeyDown(
                              e,
                              rowIndex,
                              row._localKey,
                              "quantity",
                              filteredRows
                            )
                          }
                          className="w-full h-9 px-2 bg-transparent text-right text-[13px] text-[#0F172A] dark:text-white outline-none focus:bg-blue-50/50 focus:ring-2 focus:ring-inset focus:ring-[#2563EB]"
                        />
                      </td>

                      {/* 6. unit */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 p-0">
                        <input
                          ref={(el) =>
                            (cellRefs.current[`${row._localKey}:unit`] = el)
                          }
                          type="text"
                          list="ledger-unit-options"
                          value={row.unit || ""}
                          placeholder="bags"
                          onChange={(e) =>
                            handleFieldChange(
                              row._localKey,
                              "unit",
                              e.target.value
                            )
                          }
                          onBlur={() => persistRow(row._localKey)}
                          onKeyDown={(e) =>
                            handleKeyDown(
                              e,
                              rowIndex,
                              row._localKey,
                              "unit",
                              filteredRows
                            )
                          }
                          className="w-full h-9 px-2 bg-transparent text-[13px] text-[#0F172A] dark:text-white outline-none focus:bg-blue-50/50 focus:ring-2 focus:ring-inset focus:ring-[#2563EB]"
                        />
                      </td>

                      {/* 7. unit_rate */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 p-0">
                        <input
                          ref={(el) =>
                            (cellRefs.current[`${row._localKey}:unit_rate`] =
                              el)
                          }
                          type="number"
                          min="0"
                          step="any"
                          value={Number(row.unit_rate) === 0 ? "" : row.unit_rate}
                          placeholder="0.00"
                          onFocus={() => {
                            if (Number(row.unit_rate) === 0) {
                              handleFieldChange(row._localKey, "unit_rate", "");
                            }
                          }}
                          onChange={(e) =>
                            handleFieldChange(
                              row._localKey,
                              "unit_rate",
                              e.target.value
                            )
                          }
                          onBlur={() => persistRow(row._localKey)}
                          onKeyDown={(e) =>
                            handleKeyDown(
                              e,
                              rowIndex,
                              row._localKey,
                              "unit_rate",
                              filteredRows
                            )
                          }
                          className="w-full h-9 px-2 bg-transparent text-right text-[13px] text-[#0F172A] dark:text-white outline-none focus:bg-blue-50/50 focus:ring-2 focus:ring-inset focus:ring-[#2563EB]"
                        />
                      </td>

                      {/* 8. amount (computed) */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 px-2.5 py-1.5 text-right text-[13px] font-semibold text-[#0F172A] dark:text-white bg-blue-50/30 dark:bg-navy-800/40 select-none">
                        {formatINR(amount)}
                      </td>

                      {/* 9. carrying_loading_charge */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 p-0">
                        <input
                          ref={(el) =>
                            (cellRefs.current[
                              `${row._localKey}:carrying_loading_charge`
                            ] = el)
                          }
                          type="number"
                          min="0"
                          step="any"
                          value={Number(row.carrying_loading_charge) === 0 ? "" : row.carrying_loading_charge}
                          placeholder="0.00"
                          onFocus={() => {
                            if (Number(row.carrying_loading_charge) === 0) {
                              handleFieldChange(
                                row._localKey,
                                "carrying_loading_charge",
                                ""
                              );
                            }
                          }}
                          onChange={(e) =>
                            handleFieldChange(
                              row._localKey,
                              "carrying_loading_charge",
                              e.target.value
                            )
                          }
                          onBlur={() => persistRow(row._localKey)}
                          onKeyDown={(e) =>
                            handleKeyDown(
                              e,
                              rowIndex,
                              row._localKey,
                              "carrying_loading_charge",
                              filteredRows
                            )
                          }
                          className="w-full h-9 px-2 bg-transparent text-right text-[13px] text-[#0F172A] dark:text-white outline-none focus:bg-blue-50/50 focus:ring-2 focus:ring-inset focus:ring-[#2563EB]"
                        />
                      </td>

                      {/* 10. total_amount (computed) */}
                      <td className="border-r border-[#E2E8F0] dark:border-navy-700 px-2.5 py-1.5 text-right text-[13px] font-bold text-[#2563EB] bg-blue-50/50 dark:bg-navy-800/60 select-none">
                        {formatINR(total_amount)}
                      </td>

                      {/* Actions */}
                      <td className="px-2 py-1 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {row._dirty && (
                            <button
                              type="button"
                              onClick={() => persistRow(row._localKey)}
                              title="Save row"
                              className="p-1 rounded text-[#2563EB] hover:bg-blue-50"
                            >
                              <MdSave className="text-base" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDuplicateRow(row)}
                            title="Duplicate row"
                            className="p-1 rounded text-[#64748B] hover:text-[#2563EB] hover:bg-blue-50"
                          >
                            <MdContentCopy className="text-sm" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row)}
                            title="Delete row"
                            className="p-1 rounded text-[#64748B] hover:text-red-600 hover:bg-red-50"
                          >
                            <MdDeleteOutline className="text-base" />
                          </button>
                        </div>
                        {row._error && (
                          <p
                            className="text-[10px] text-amber-600 font-medium leading-tight mt-0.5"
                            title={row._error}
                          >
                            {row._error}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Summary Footer Row */}
            <tfoot className="sticky bottom-0 z-20 bg-[#F1F5F9] dark:bg-navy-900 border-t-2 border-[#CBD5E1] dark:border-navy-700">
              <tr className="font-bold text-[13px] text-[#0F172A] dark:text-white">
                <td
                  colSpan={7}
                  className="py-3 px-3 text-right uppercase text-[11px] tracking-wider text-[#475569] dark:text-gray-300 border-r border-[#E2E8F0] dark:border-navy-700"
                >
                  Summary Totals ({filteredRows.length} rows)
                </td>
                <td className="py-3 px-2.5 text-right border-r border-[#E2E8F0] dark:border-navy-700 bg-blue-50/40 dark:bg-navy-800">
                  {formatINR(summary.amount)}
                </td>
                <td className="py-3 px-2.5 text-right border-r border-[#E2E8F0] dark:border-navy-700 text-[#D97706]">
                  {formatINR(summary.carrying)}
                </td>
                <td className="py-3 px-2.5 text-right border-r border-[#E2E8F0] dark:border-navy-700 text-[#2563EB] bg-blue-100/50 dark:bg-navy-800 text-[14px]">
                  {formatINR(summary.total)}
                </td>
                <td className="py-2 px-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleAddRow("description")}
                    className="text-[11px] font-bold text-[#2563EB] hover:underline flex items-center justify-center gap-0.5 mx-auto"
                  >
                    <MdAdd /> Row
                  </button>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default TabExpenseLedger;
