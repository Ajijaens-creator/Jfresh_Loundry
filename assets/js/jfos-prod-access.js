/* ==========================================================================
   JFRESH OS — Production Account Access Matrix · JF-FIX-PROD-006 (demo, Beta only).
   NP Production Account & Workflow Access Alignment v1.0 (PIC Anik SriEka).

   Source of truth: Google Sheet "Modul", sheet "Portal Production", range A1:M150,
   read 2026-12-11: 9 employees (E..M) x 149 submodule entries (rows 2..150).
   The snapshot below is a copy of that read: 'T' = TRUE, 'F' = FALSE, '?' = blank
   or invalid. Only 'T' counts as a grant; blank / invalid is never a grant.

   Every entry is mapped to what it really is in the app: a screen, a section, a
   tab, a filter or an action (no 149 new pages), the screen that holds it, the
   permission that opens it, and a class:
     std      = standard operational access: the Production role template has the
                permission, the account can open / do it with its own identity.
     auth     = the sheet says TRUE, but the action is an existing administrative
                authority (Section 07). The employee can see / report / request;
                the decision keeps its own permission (authPerm), which is NOT given.
                Reported as a conflict, never resolved by granting.
     decision = the function lives on a screen of another role and needs a
                permission the Production template does not have today. Not granted
                here; listed as an outstanding decision for the PIC.
     gap      = no demo source yet (not built, or waiting for another PR / HG).
   This file grants nothing. It reads the role template and reports.
   ========================================================================== */
(function (root) {
  'use strict';
  var M = {};
  M.SOURCE = { file: 'Modul', sheet: 'Portal Production', range: 'A1:M150', read: '2026-12-11',
    employees: ["Ni Wayan Balik", "Kadek Suriani", "A.A Istri Mayuniari", "I Putu Andika Yasa", "I Ketut Ganti", "Desak Putu Eka Sriani", "Ni Nyoman Lestari", "Putu Adri S. Putra", "Putu Astri"] };
  // Column E..M in sheet order -> demo username (JFPRODWS.REGISTER).
  M.USERS = ['wayan.balik', 'kadek.suriani', 'istri.mayuniari', 'andika.yasa', 'ketut.ganti', 'eka.sriani', 'nyoman.lestari', 'adri.putra', 'putu.astri'];
  M.GRANTS = {
    'wayan.balik': 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'kadek.suriani': 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'istri.mayuniari': 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'andika.yasa': 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'ketut.ganti': 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'eka.sriani': 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'nyoman.lestari': 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'adri.putra': 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'putu.astri': 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT'
  };
  // [no, menu key, submodule, kind, screen, permission, class, authority / missing permission, note]
  M.ROWS = [
['1.1', 'pdash', "Task Overview", 'section', 'PRD-HOM-001', 'prod.ws', 'std', null, ""],
    ['1.2', 'pdash', "Logistics Overview", 'section', 'PRD-HOM-001', 'prod.ws', 'std', null, ""],
    ['1.3', 'pdash', "Production Overview", 'section', 'PRD-HOM-001', 'prod.ws', 'std', null, ""],
    ['1.4', 'pdash', "Machine Availability", 'section', 'PRD-HOM-001', 'prod.ws', 'std', null, ""],
    ['1.5', 'pdash', "Production Attention", 'section', 'PRD-HOM-001', 'prod.ws', 'std', null, ""],
    ['1.6', 'pdash', "My Performance Overview", 'section', 'PRD-HOM-001', 'prod.ws', 'std', null, ""],
    ['1.7', 'pdash', "My Contribution by Workflow", 'section', 'PRD-HOM-001', 'prod.ws', 'std', null, ""],
    ['2.1', 'ptask', "Available Tasks", 'tab', 'PRD-TSK-001', 'prod.ws', 'std', null, ""],
    ['2.2', 'ptask', "In Progress", 'tab', 'PRD-TSK-001', 'prod.ws', 'std', null, ""],
    ['2.3', 'ptask', "On Hold", 'tab', 'PRD-TSK-001', 'prod.ws', 'std', null, ""],
    ['2.4', 'ptask', "Completed Tasks", 'tab', 'PRD-TSK-001', 'prod.ws', 'std', null, ""],
    ['2.5', 'ptask', "Collaborative Tasks", 'tab', 'PRD-TSK-001', 'prod.ws', 'gap', null, "Collaborative Task (JFTASK) ada di PR #36, belum di-merge ke beta"],
    ['2.6', 'ptask', "Task Assignment", 'action', 'PRD-TSK-001', 'prod.ws', 'auth', "prod.spv", "Penugasan tugas = Supervisor Assignment (spvAssign)"],
    ['2.7', 'ptask', "Join Task", 'action', 'PRD-TSK-001', 'prod.ws', 'gap', null, "Join Task (JFTASK) ada di PR #36, belum di-merge ke beta"],
    ['2.8', 'ptask', "Task Reassignment", 'action', 'PRD-TSK-001', 'prod.ws', 'auth', "prod.spv", "Reassignment = Supervisor Assignment (spvAssign)"],
    ['3.1', 'ppick', "Pickup Request", 'section', 'ORDER-001', 'lg.drv.task', 'decision', "lg.order.view", "Daftar permintaan pickup ada di layar Dispatcher (ORDER-001); karyawan melihat pickup yang ditugaskan ke dirinya"],
    ['3.2', 'ppick', "On Demand Pickup", 'section', 'ORDER-001', 'lg.drv.task', 'decision', "lg.order.view", "Pickup on demand = order pickup di layar Dispatcher"],
    ['3.3', 'ppick', "Recurring Pickup", 'section', 'SCHEDULE-001', 'lg.drv.task', 'decision', "lg.schedule.view", "Jadwal pickup rutin di layar Dispatcher (SCHEDULE-001)"],
    ['3.4', 'ppick', "Pickup Schedule", 'section', 'DRIVER-MOB-001', 'lg.drv.task', 'decision', "lg.schedule.view", "Jadwal pickup pribadi tampil di Pickup; jadwal semua rute = Dispatcher"],
    ['3.5', 'ppick', "Pickup Confirmation", 'action', 'DRIVER-MOB-003', 'lg.drv.task', 'std', null, "Hanya untuk trip yang ditugaskan ke akun sendiri"],
    ['3.6', 'ppick', "Pickup Execution", 'screen', 'DRIVER-MOB-002', 'lg.drv.task', 'std', null, "Hanya untuk trip yang ditugaskan ke akun sendiri; Clock In wajib"],
    ['3.7', 'ppick', "Actual Quantity", 'section', 'DRIVER-MOB-003', 'lg.drv.task', 'std', null, ""],
    ['3.8', 'ppick', "Pickup Evidence", 'screen', 'EVIDENCE-001', 'lg.evidence.view', 'std', null, ""],
    ['3.9', 'ppick', "Pickup Handover", 'screen', 'HANDOVER-001', 'lg.handover', 'std', null, ""],
    ['3.10', 'ppick', "Pickup History", 'screen', 'TIMELINE-001', 'lg.timeline', 'std', null, ""],
    ['4.1', 'prcv', "Incoming Laundry", 'screen', 'ARRIVAL-001', 'lg.arrival', 'std', null, ""],
    ['4.2', 'prcv', "Walk-in Receiving", 'screen', 'OPS-RCV-003', 'prod.t1', 'decision', "ops.receive", "Terima Langsung (walk-in) memakai izin ops.receive yang sengaja tidak diberikan ke Production (PR #26)"],
    ['4.3', 'prcv', "Pickup Receiving", 'screen', 'PROD-RCV-001', 'prod.t1', 'std', null, ""],
    ['4.4', 'prcv', "Quantity Verification", 'section', 'PROD-RCV-002', 'prod.t1', 'std', null, ""],
    ['4.5', 'prcv', "Quantity Discrepancy", 'screen', 'PROD-DIS-001', 'prod.t1', 'std', null, "Lapor selisih: karyawan. Keputusan Quantity Correction tetap Supervisor (rcvReview, prod.spv)"],
    ['4.6', 'prcv', "Weighing", 'screen', 'PROD-WGT-001', 'prod.t1', 'std', null, ""],
    ['4.7', 'prcv', "Sorting", 'screen', 'PROD-SORT-002', 'prod.t1', 'std', null, ""],
    ['4.8', 'prcv', "Batch Builder", 'screen', 'PROD-BATCH-001', 'prod.t1', 'std', null, ""],
    ['4.9', 'prcv', "Mixed Customer Batch", 'section', 'PROD-BATCH-001', 'prod.t1', 'std', null, ""],
    ['4.10', 'prcv', "Handover", 'screen', 'PROD-HO-001', 'prod.ho12', 'std', null, ""],
    ['4.11', 'prcv', "Receiving History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['5.1', 'pwash', "Incoming Handover", 'section', 'HOM-T2-001', 'prod.t2', 'std', null, ""],
    ['5.2', 'pwash', "Washing Queue", 'screen', 'PROD-WASH-001', 'prod.t2', 'std', null, ""],
    ['5.3', 'pwash', "Washing", 'screen', 'PROD-WASH-002', 'prod.t2', 'std', null, ""],
    ['5.4', 'pwash', "Spinning", 'section', 'PROD-WASH-002', 'prod.t2', 'std', null, "Fungsi Spinning pada mesin Washing+Spinning (JF-FIX-PROD-004)"],
    ['5.5', 'pwash', "Drying", 'screen', 'PROD-DRY-002', 'prod.t2', 'std', null, ""],
    ['5.6', 'pwash', "Machine Selection", 'section', 'PROD-WASH-002', 'prod.t2', 'std', null, ""],
    ['5.7', 'pwash', "Machine Availability", 'screen', 'PROD-MACH-001', 'prod.mach', 'std', null, ""],
    ['5.8', 'pwash', "Capacity Validation", 'section', 'PROD-WASH-002', 'prod.t2', 'std', null, "Validasi kapasitas otomatis (aturan existing)"],
    ['5.9', 'pwash', "Chemical Usage", 'section', 'PROD-WASH-002', 'prod.t2', 'gap', null, "Pencatatan pemakaian chemical belum ada (hanya program cuci). Chemical Usage Correction tetap otoritas admin"],
    ['5.10', 'pwash', "Rewash", 'screen', 'PROD-REWASH-001', 'prod.t3', 'std', null, "Ajukan rewash: karyawan. Keputusan rework tetap Supervisor (rwDecide)"],
    ['5.11', 'pwash', "Machine Breakdown", 'action', 'PROD-ISSUE-002', 'prod.issue', 'std', null, "Lapor kerusakan: karyawan. Machine Release tetap Supervisor"],
    ['5.12', 'pwash', "Machine Transfer", 'action', 'PROD-WASH-002', 'prod.t2', 'gap', null, "Pindah mesin di tengah proses belum dibuat"],
    ['5.13', 'pwash', "Handover", 'screen', 'PROD-HO-002', 'prod.ho23', 'std', null, ""],
    ['5.14', 'pwash', "Washing & Drying History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['6.1', 'pfin', "Incoming Handover", 'section', 'HOM-T3-001', 'prod.t3', 'std', null, ""],
    ['6.2', 'pfin', "Finishing Queue", 'screen', 'PROD-FIN-001', 'prod.t3', 'std', null, ""],
    ['6.3', 'pfin', "Ironing", 'section', 'PROD-FIN-002', 'prod.t3', 'std', null, ""],
    ['6.4', 'pfin', "Folding", 'section', 'PROD-FIN-002', 'prod.t3', 'std', null, ""],
    ['6.5', 'pfin', "Grouping", 'section', 'PROD-FIN-002', 'prod.t3', 'gap', null, "Grouping hasil finishing belum dibuat"],
    ['6.6', 'pfin', "Perfume Usage", 'section', 'PROD-FIN-002', 'prod.t3', 'gap', null, "Pemakaian parfum belum dicatat (Inventory belum terhubung)"],
    ['6.7', 'pfin', "Partial Finishing", 'action', 'PROD-FIN-002', 'prod.t3', 'gap', null, "Partial Finishing belum dibuat"],
    ['6.8', 'pfin', "Pending Finishing", 'tab', 'PROD-FIN-001', 'prod.t3', 'std', null, "Antrean Pending Finishing (fin_q)"],
    ['6.9', 'pfin', "Rework", 'screen', 'PROD-REWASH-001', 'prod.t3', 'std', null, ""],
    ['6.10', 'pfin', "Handover", 'action', 'PROD-FIN-002', 'prod.t3', 'std', null, "Selesai finishing masuk antrean QC"],
    ['6.11', 'pfin', "Finishing History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['7.1', 'pqc', "Incoming Handover", 'section', 'HOM-T3-001', 'prod.t3', 'std', null, ""],
    ['7.2', 'pqc', "QC Queue", 'screen', 'PROD-QC-001', 'prod.t3', 'std', null, ""],
    ['7.3', 'pqc', "Quality Inspection", 'screen', 'PROD-QC-002', 'prod.t3', 'std', null, ""],
    ['7.4', 'pqc', "QC Pass", 'action', 'PROD-QC-002', 'prod.t3', 'std', null, ""],
    ['7.5', 'pqc', "QC Fail", 'action', 'PROD-QC-002', 'prod.t3', 'std', null, ""],
    ['7.6', 'pqc', "Partial QC", 'action', 'PROD-QC-002', 'prod.t3', 'std', null, ""],
    ['7.7', 'pqc', "Rewash Request", 'action', 'PROD-QC-002', 'prod.t3', 'std', null, ""],
    ['7.8', 'pqc', "Rework Request", 'action', 'PROD-QC-002', 'prod.t3', 'std', null, ""],
    ['7.9', 'pqc', "QC Reinspection", 'action', 'PROD-REWASH-001', 'prod.t3', 'std', null, "Pemeriksaan ulang setelah rework"],
    ['7.10', 'pqc', "QC Correction", 'action', 'PROD-QC-002', 'prod.t3', 'auth', "prod.spv", "QC Correction tetap Supervisor"],
    ['7.11', 'pqc', "Handover", 'action', 'PROD-QC-002', 'prod.t3', 'std', null, ""],
    ['7.12', 'pqc', "QC History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['8.1', 'ppack', "Incoming Handover", 'section', 'HOM-T3-001', 'prod.t3', 'std', null, ""],
    ['8.2', 'ppack', "Packing Queue", 'screen', 'PROD-PACK-001', 'prod.t3', 'std', null, ""],
    ['8.3', 'ppack', "Packing Execution", 'screen', 'PROD-PACK-002', 'prod.t3', 'std', null, ""],
    ['8.4', 'ppack', "Partial Packing", 'action', 'PROD-PACK-002', 'prod.t3', 'std', null, "JF-FIX-PROD-005"],
    ['8.5', 'ppack', "Packing Material Usage", 'section', 'PROD-PACK-002', 'prod.t3', 'gap', null, "Pemakaian bahan packing belum dicatat. Packing Material Correction tetap otoritas admin"],
    ['8.6', 'ppack', "Package Identification", 'section', 'PROD-PACK-002', 'prod.t3', 'std', null, ""],
    ['8.7', 'ppack', "QR Code & Barcode", 'section', 'PROD-PACK-002', 'prod.t3', 'std', null, ""],
    ['8.8', 'ppack', "Label Printing", 'action', 'PROD-PACK-002', 'prod.t3', 'std', null, ""],
    ['8.9', 'ppack', "Label Reprint", 'action', 'STG-001', 'stg.view', 'auth', "stg.label", "Label Reprint tetap Supervisor"],
    ['8.10', 'ppack', "Repacking", 'action', 'PROD-PACK-002', 'prod.t3', 'gap', null, "Repacking belum dibuat di Production"],
    ['8.11', 'ppack', "Handover", 'action', 'PROD-PACK-002', 'prod.ho3l', 'std', null, "Kirim ke Storage (JF-FIX-PROD-005)"],
    ['8.12', 'ppack', "Packing History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['9.1', 'pstg', "Storage Overview", 'section', 'STG-001', 'stg.view', 'std', null, ""],
    ['9.2', 'pstg', "Stored Orders", 'tab', 'STG-001', 'stg.view', 'std', null, ""],
    ['9.3', 'pstg', "Put Away", 'action', 'STG-001', 'stg.move', 'std', null, ""],
    ['9.4', 'pstg', "Rack Map", 'tab', 'STG-001', 'stg.view', 'std', null, ""],
    ['9.5', 'pstg', "Rack Master", 'tab', 'STG-001', 'stg.view', 'auth', "stg.rack", "Rack Master Management tetap Supervisor (lihat boleh, ubah tidak)"],
    ['9.6', 'pstg', "Partial Storage", 'action', 'STG-001', 'stg.move', 'std', null, ""],
    ['9.7', 'pstg', "Rack Transfer", 'action', 'STG-001', 'stg.move', 'std', null, ""],
    ['9.8', 'pstg', "Retrieval", 'action', 'STG-001', 'stg.move', 'std', null, ""],
    ['9.9', 'pstg', "Return to Rack", 'action', 'STG-001', 'stg.move', 'std', null, ""],
    ['9.10', 'pstg', "Storage Aging", 'tab', 'STG-001', 'stg.view', 'std', null, ""],
    ['9.11', 'pstg', "Storage Reminder", 'tab', 'STG-001', 'stg.view', 'std', null, ""],
    ['9.12', 'pstg', "Stored Package QC Issue", 'action', 'STG-001', 'stg.issue', 'std', null, "Lapor: karyawan. Otorisasi Return to QC tetap Supervisor (stg.qc)"],
    ['9.13', 'pstg', "Storage History", 'tab', 'STG-001', 'stg.view', 'std', null, ""],
    ['10.1', 'pdlv', "Ready for Delivery", 'screen', 'PROD-READY-001', 'prod.t3', 'std', null, ""],
    ['10.2', 'pdlv', "Delivery Schedule", 'section', 'DISP-001', 'dlv.drv', 'decision', "dlv.view", "Jadwal delivery semua rute ada di Dispatch Board (DISP-001); karyawan melihat delivery yang ditugaskan ke dirinya"],
    ['10.3', 'pdlv', "Delivery Assignment", 'action', 'DISP-001', 'dlv.drv', 'auth', "lg.dispatch", "Penugasan delivery = Dispatcher/Supervisor"],
    ['10.4', 'pdlv', "Delivery Execution", 'screen', 'DRV-HO-001', 'dlv.drv', 'std', null, "Hanya untuk delivery yang ditugaskan ke akun sendiri; Clock In wajib"],
    ['10.5', 'pdlv', "Partial Delivery", 'action', 'DRV-HO-001', 'dlv.drv', 'auth', "dlv.issue.manage", "Lapor terima sebagian: karyawan. Partial Delivery Authorization tetap Supervisor"],
    ['10.6', 'pdlv', "Self Collection", 'screen', 'OPS-DLV-004', 'dlv.drv', 'decision', "ops.deliver", "Diambil di Plant (OPS-DLV-004) memakai ops.deliver yang sengaja tidak diberikan (BR-19)"],
    ['10.7', 'pdlv', "Partial Self Collection", 'action', 'OPS-DLV-004', 'dlv.drv', 'decision', "ops.deliver", "Sama dengan Self Collection"],
    ['10.8', 'pdlv', "Direct Handover", 'action', 'PROD-PACK-002', 'prod.t3', 'auth', "prod.spv", "Direct Handover tetap Supervisor (JF-FIX-PROD-005)"],
    ['10.9', 'pdlv', "Receipt Confirmation", 'screen', 'DLV-POD-001', 'dlv.drv', 'std', null, ""],
    ['10.10', 'pdlv', "Unsuccessful Delivery", 'screen', 'DLV-ISSUE-001', 'dlv.issue.report', 'std', null, ""],
    ['10.11', 'pdlv', "Delivery History", 'screen', 'REL-001', 'dlv.release.view', 'std', null, ""],
    ['11.1', 'pchk', "Opening Checklist", 'tab', 'CHK-001', 'chk.do', 'std', null, ""],
    ['11.2', 'pchk', "Production Area Checklist", 'tab', 'CHK-001', 'chk.do', 'std', null, ""],
    ['11.3', 'pchk', "Machine Checklist", 'tab', 'CHK-001', 'chk.do', 'std', null, ""],
    ['11.4', 'pchk', "Function-specific Machine Checklist", 'tab', 'CHK-001', 'chk.do', 'gap', null, "Checklist per fungsi mesin belum dibuat"],
    ['11.5', 'pchk', "Storage Area Checklist", 'tab', 'CHK-001', 'chk.do', 'gap', null, "Checklist area storage belum dibuat"],
    ['11.6', 'pchk', "Closing Checklist", 'tab', 'CHK-001', 'chk.do', 'std', null, ""],
    ['11.7', 'pchk', "Checklist History", 'screen', 'CHK-002', 'chk.view', 'std', null, ""],
    ['12.1', 'piss', "Create Issue", 'screen', 'PROD-ISSUE-002', 'prod.issue', 'std', null, ""],
    ['12.2', 'piss', "Open Issues", 'tab', 'PROD-ISSUE-002', 'prod.issue', 'std', null, ""],
    ['12.3', 'piss', "Quantity Discrepancy", 'filter', 'PROD-ISSUE-002', 'prod.issue', 'std', null, ""],
    ['12.4', 'piss', "Damaged Linen", 'filter', 'PROD-ISSUE-002', 'prod.issue', 'std', null, ""],
    ['12.5', 'piss', "Missing Linen", 'filter', 'PROD-ISSUE-002', 'prod.issue', 'std', null, ""],
    ['12.6', 'piss', "Machine Breakdown", 'filter', 'PROD-ISSUE-002', 'prod.issue', 'std', null, ""],
    ['12.7', 'piss', "Material & Stock Issue", 'filter', 'PROD-ISSUE-002', 'prod.issue', 'std', null, ""],
    ['12.8', 'piss', "Quality Issue", 'filter', 'PROD-ISSUE-002', 'prod.issue', 'std', null, ""],
    ['12.9', 'piss', "Storage Issue", 'action', 'STG-001', 'stg.issue', 'std', null, ""],
    ['12.10', 'piss', "Delivery Issue", 'screen', 'DLV-ISSUE-001', 'dlv.issue.report', 'std', null, ""],
    ['12.11', 'piss', "Issue History", 'tab', 'PROD-ISSUE-002', 'prod.issue', 'std', null, ""],
    ['13.1', 'phis', "My Activity History", 'section', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['13.2', 'phis', "Task History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['13.3', 'phis', "Collaborative Task History", 'filter', 'PROD-HIS-001', 'prod.history', 'gap', null, "Riwayat tugas kolaboratif menunggu PR #36"],
    ['13.4', 'phis', "Reassignment History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, "Lihat saja"],
    ['13.5', 'phis', "Handover History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['13.6', 'phis', "Material Usage History", 'filter', 'PROD-HIS-001', 'prod.history', 'gap', null, "Pemakaian material belum dicatat"],
    ['13.7', 'phis', "Machine Usage History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['13.8', 'phis', "QC History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['13.9', 'phis', "Storage Movement History", 'filter', 'STG-001', 'stg.view', 'std', null, ""],
    ['13.10', 'phis', "Delivery History", 'filter', 'PROD-HIS-001', 'prod.history', 'std', null, ""],
    ['14.1', 'pperf', "Personal Performance Overview", 'section', 'PERF-001', 'perf.self', 'std', null, ""],
    ['14.2', 'pperf', "Completed Tasks", 'section', 'PERF-001', 'perf.self', 'std', null, ""],
    ['14.3', 'pperf', "Collaborative Tasks", 'section', 'PERF-001', 'perf.self', 'gap', null, "Menunggu PR #36 (JFTASK)"],
    ['14.4', 'pperf', "Productive Hours", 'section', 'PERF-001', 'perf.self', 'gap', null, "Menunggu PR #36 (JFTASK)"],
    ['14.5', 'pperf', "Task Participation", 'section', 'PERF-001', 'perf.self', 'gap', null, "Menunggu keputusan D-1 (HG)"],
    ['14.6', 'pperf', "Quantity Contribution", 'section', 'PERF-001', 'perf.self', 'gap', null, "Menunggu keputusan D-2 (HG)"],
    ['14.7', 'pperf', "Contribution by Workflow", 'section', 'PRD-HOM-001', 'prod.ws', 'std', null, ""],
    ['14.8', 'pperf', "Quality Performance", 'section', 'PERF-001', 'perf.self', 'std', null, ""],
    ['14.9', 'pperf', "Logistics Performance", 'section', 'PERF-001', 'perf.self', 'std', null, ""],
    ['14.10', 'pperf', "Team Summary", 'section', 'PERF-001', 'perf.self', 'auth', "perf.view", "Ringkasan tim = data karyawan lain, tetap Supervisor/HG"],
    ['14.11', 'pperf', "Performance History", 'section', 'PERF-001', 'perf.self', 'std', null, ""],
    ['14.12', 'pperf', "Performance Review History", 'section', 'PERF-001', 'perf.self', 'gap', null, "Riwayat review kinerja ada di HG Core, belum terhubung"]
  ];
  M.KINDS = ['screen', 'section', 'tab', 'filter', 'action'];
  M.CLASSES = ['std', 'auth', 'decision', 'gap'];
  M.entries = function () {
    return M.ROWS.map(function (r, i) { return { i: i, no: r[0], menu: r[1], sub: r[2], kind: r[3], screen: r[4], perm: r[5], cls: r[6], authPerm: r[7], note: r[8] }; });
  };
  M.granted = function (u, i) { var g = M.GRANTS[u]; return !!(g && g.charAt(i) === 'T'); };

  /* Reconciliation of one account against the matrix (Section 13). X = JFACCESS.
     Per entry: sheet grant, module permission held, screen open, status:
       ok        sheet TRUE and std and permission + screen OK
       conflict  sheet TRUE but class auth/decision (permission withheld on purpose)
       pending   sheet TRUE but class gap (no source yet)
       missing   sheet TRUE, class std, but permission or screen fails  (must be 0)
       denied    sheet FALSE / blank (no access expected)                         */
  M.reconcile = function (X, u) {
    var us = X.USERS.filter(function (z) { return z.u === u; })[0];
    if (!us) return null;
    var c = X.resolve(us.id, { portal: 'production' });
    if (!c || !c.ok) return { u: u, ok: false, code: c && c.code };
    return { u: u, uid: us.id, emp: us.emp, role: c.roleKey, ok: true, rows: M.entries().map(function (e) {
      var g = M.granted(u, e.i), hasP = c.perms.indexOf(e.perm) >= 0, scr = !!X.canScreen(c, e.screen), hasA = e.authPerm ? c.perms.indexOf(e.authPerm) >= 0 : null, st;
      if (!g) st = 'denied';
      else if (e.cls === 'std') st = hasP && scr ? 'ok' : 'missing';
      else if (e.cls === 'gap') st = 'pending';
      else st = 'conflict';
      return { no: e.no, menu: e.menu, sub: e.sub, kind: e.kind, screen: e.screen, perm: e.perm, cls: e.cls, sheet: g, perm_ok: hasP, screen_ok: scr, authPerm: e.authPerm, authHeld: hasA, st: st, note: e.note };
    }) };
  };
  M.summary = function (X) {
    var out = { accounts: 0, mappings: 0, ok: 0, conflict: 0, pending: 0, missing: 0, denied: 0 };
    M.USERS.forEach(function (u) { var r = M.reconcile(X, u); if (!r || !r.ok) return; out.accounts++; r.rows.forEach(function (x) { out.mappings++; out[x.st]++; }); });
    return out;
  };

  root.JFPRODACC = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
