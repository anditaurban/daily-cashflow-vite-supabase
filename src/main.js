import './styles.css';
import {
  createTransaction,
  deleteTransaction,
  fetchTransactions,
  updateTransaction,
} from './services/transactionService.js';
import {
  calculateBalance,
  calculateExpense,
  calculateIncome,
} from './utils/calculations.js';

const app = document.querySelector('#app');
const themeStorageKey = 'daily-cashflow-theme';
const themeStates = ['system', 'light', 'dark'];

let isSubmitting = false;
let transactions = [];
let isLoadingTransactions = true;
let transactionError = '';
let editingTransactionId = null;
let deletingTransactionId = null;
let pendingDeleteTransactionId = null;
let toastTimeoutId = null;
let currentToast = null;
let themeState = getStoredTheme();
let filters = {
  date: '',
  month: '',
};

function getStoredTheme() {
  const storedTheme = localStorage.getItem(themeStorageKey);
  return themeStates.includes(storedTheme) ? storedTheme : 'system';
}

function getEffectiveTheme() {
  if (themeState !== 'system') {
    return themeState;
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme() {
  const effectiveTheme = getEffectiveTheme();
  document.documentElement.classList.toggle('dark', effectiveTheme === 'dark');
  document.documentElement.dataset.theme = themeState;
}

function saveTheme(nextTheme) {
  themeState = nextTheme;
  localStorage.setItem(themeStorageKey, nextTheme);
  applyTheme();
  renderHeaderState();
}

function toggleTheme() {
  const currentIndex = themeStates.indexOf(themeState);
  const nextTheme = themeStates[(currentIndex + 1) % themeStates.length];
  saveTheme(nextTheme);
  showToast(`Tema ${nextTheme} aktif.`, 'success');
}

function getThemeLabel() {
  if (themeState === 'system') {
    return 'System';
  }

  return themeState === 'dark' ? 'Dark' : 'Light';
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(date) {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));
}

function getFilteredTransactions() {
  return transactions.filter((transactionData) => {
    const matchesDate = filters.date ? transactionData.date === filters.date : true;
    const matchesMonth = filters.month ? transactionData.date.startsWith(filters.month) : true;

    return matchesDate && matchesMonth;
  });
}

function getSummaryData() {
  const filteredTransactions = getFilteredTransactions();
  const totalIncome = calculateIncome(filteredTransactions);
  const totalExpense = calculateExpense(filteredTransactions);
  const currentBalance = calculateBalance(totalIncome, totalExpense);

  return {
    totalIncome,
    totalExpense,
    currentBalance,
  };
}

function renderHeader() {
  return `
    <header id="app-header" class="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/80">
      <nav class="mx-auto flex min-h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8" aria-label="Navigasi utama">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-sm font-bold text-white shadow-sm dark:bg-indigo-500">
            DC
          </div>
          <div>
            <p class="text-sm font-semibold text-slate-950 dark:text-slate-50">Daily Cashflow</p>
            <p class="text-xs text-slate-500 dark:text-slate-400">Dashboard keuangan harian</p>
          </div>
        </div>

        <button
          type="button"
          id="theme-toggle"
          class="min-h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-300 dark:focus:ring-offset-slate-950"
          aria-label="Ganti tema tampilan"
        >
          ${getThemeLabel()}
        </button>
      </nav>
    </header>
  `;
}

function renderSummaryCards() {
  const { totalIncome, totalExpense, currentBalance } = getSummaryData();

  return `
    <section id="summary-cards" class="grid gap-4 lg:grid-cols-3" aria-label="Ringkasan cashflow">
      <article class="lg:col-span-3 overflow-hidden rounded-3xl border border-indigo-500/15 bg-gradient-to-br from-indigo-600 to-slate-950 p-6 text-white shadow-sm transition duration-200 hover:shadow-md dark:from-indigo-500 dark:to-slate-900">
        <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="text-sm font-medium text-indigo-100">Current Balance</p>
            <p class="mt-3 text-3xl font-bold tracking-normal sm:text-4xl">${formatCurrency(currentBalance)}</p>
          </div>
          <div class="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-indigo-50 backdrop-blur">
            <p class="text-xs uppercase tracking-wide text-indigo-100">Trend</p>
            <p class="mt-1 font-semibold">Realtime dari data aktif</p>
          </div>
        </div>
      </article>

      <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Total Income</p>
        <p class="mt-3 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">${formatCurrency(totalIncome)}</p>
        <p class="mt-2 text-xs text-slate-500 dark:text-slate-400">Masuk pada data tampil</p>
      </article>

      <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Total Expense</p>
        <p class="mt-3 text-2xl font-semibold text-rose-600 dark:text-rose-400">${formatCurrency(totalExpense)}</p>
        <p class="mt-2 text-xs text-slate-500 dark:text-slate-400">Keluar pada data tampil</p>
      </article>

      <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Data Aktif</p>
        <p class="mt-3 text-2xl font-semibold text-slate-950 dark:text-slate-50">${getFilteredTransactions().length}</p>
        <p class="mt-2 text-xs text-slate-500 dark:text-slate-400">Transaksi sesuai filter</p>
      </article>
    </section>
  `;
}

function renderTransactionForm() {
  const formTitle = editingTransactionId ? 'Edit Transaksi' : 'Tambah Transaksi';
  const submitLabel = editingTransactionId ? 'Update Transaksi' : 'Simpan Transaksi';

  return `
    <section class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6" aria-labelledby="transaction-form-title">
      <div class="mb-6 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">Transaction Form</p>
          <h2 id="transaction-form-title" class="mt-1 text-2xl font-semibold text-slate-950 dark:text-slate-50">${formTitle}</h2>
        </div>
        <p class="text-sm text-slate-500 dark:text-slate-400">Data tersimpan ke Supabase</p>
      </div>

      <form id="transaction-form" class="grid gap-4 md:grid-cols-2">
        <label class="block">
          <span class="text-sm font-medium text-slate-700 dark:text-slate-300">Tanggal</span>
          <input
            type="date"
            name="date"
            required
            class="mt-2 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-950 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-50 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
          />
        </label>

        <label class="block">
          <span class="text-sm font-medium text-slate-700 dark:text-slate-300">Tipe</span>
          <select
            name="type"
            required
            class="mt-2 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-950 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-50 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
          >
            <option value="">Pilih tipe</option>
            <option value="income">Pemasukan</option>
            <option value="expense">Pengeluaran</option>
          </select>
        </label>

        <label class="block">
          <span class="text-sm font-medium text-slate-700 dark:text-slate-300">Kategori</span>
          <select
            name="category"
            required
            class="mt-2 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-950 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-50 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
          >
            <option value="">Pilih kategori</option>
            <option value="Gaji">Gaji</option>
            <option value="Bonus">Bonus</option>
            <option value="Penjualan">Penjualan</option>
            <option value="Makan">Makan</option>
            <option value="Transportasi">Transportasi</option>
            <option value="Belanja">Belanja</option>
            <option value="Tagihan">Tagihan</option>
            <option value="Lainnya">Lainnya</option>
          </select>
        </label>

        <label class="block">
          <span class="text-sm font-medium text-slate-700 dark:text-slate-300">Nominal</span>
          <input
            type="number"
            name="amount"
            min="1"
            placeholder="0"
            required
            class="mt-2 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-950 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-50 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
          />
        </label>

        <label class="block md:col-span-2">
          <span class="text-sm font-medium text-slate-700 dark:text-slate-300">Catatan</span>
          <textarea
            name="note"
            rows="3"
            class="mt-2 w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-950 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-50 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
          ></textarea>
        </label>

        <div class="md:col-span-2">
          <div class="flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              id="submit-button"
              class="min-h-11 w-full rounded-2xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus:ring-offset-slate-900 sm:w-auto"
            >
              ${submitLabel}
            </button>
            <button
              type="button"
              id="cancel-edit-button"
              class="${editingTransactionId ? '' : 'hidden '}min-h-11 w-full rounded-2xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:ring-offset-slate-900 sm:w-auto"
            >
              Batal Edit
            </button>
          </div>
        </div>
      </form>
    </section>
  `;
}

function renderTransactionFilters() {
  return `
    <section class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6" aria-labelledby="transaction-filter-title">
      <div class="mb-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">Filter Bar</p>
        <h2 id="transaction-filter-title" class="mt-1 text-xl font-semibold text-slate-950 dark:text-slate-50">Filter Transaksi</h2>
      </div>

      <div class="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <label class="block">
          <span class="text-sm font-medium text-slate-700 dark:text-slate-300">Tanggal</span>
          <input
            type="date"
            id="filter-date"
            value="${filters.date}"
            class="mt-2 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-950 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-50 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
          />
        </label>

        <label class="block">
          <span class="text-sm font-medium text-slate-700 dark:text-slate-300">Bulan</span>
          <input
            type="month"
            id="filter-month"
            value="${filters.month}"
            class="mt-2 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-950 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-50 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
          />
        </label>

        <button
          type="button"
          id="clear-filter-button"
          class="min-h-11 w-full rounded-2xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:ring-offset-slate-900 md:w-auto"
        >
          Reset Filter
        </button>
      </div>
    </section>
  `;
}

function getTransactionFormData(form) {
  const formData = new FormData(form);

  return {
    date: formData.get('date').trim(),
    type: formData.get('type').trim(),
    category: formData.get('category').trim(),
    amount: Number(formData.get('amount')),
    note: formData.get('note').trim() || null,
  };
}

function validateTransaction(transactionData) {
  if (!transactionData.date) {
    return 'Tanggal wajib diisi.';
  }

  if (!transactionData.type) {
    return 'Tipe wajib dipilih.';
  }

  if (!['income', 'expense'].includes(transactionData.type)) {
    return 'Tipe transaksi tidak valid.';
  }

  if (!transactionData.category) {
    return 'Kategori wajib dipilih.';
  }

  if (!transactionData.amount || transactionData.amount <= 0) {
    return 'Nominal harus lebih dari 0.';
  }

  return '';
}

function showToast(message, type = 'success') {
  currentToast = {
    message,
    type,
  };
  renderToastState();

  window.clearTimeout(toastTimeoutId);
  toastTimeoutId = window.setTimeout(() => {
    currentToast = null;
    renderToastState();
  }, 3000);
}

function renderToastContainer() {
  return '<div id="toast-container" class="fixed right-4 top-20 z-50 w-[calc(100%-2rem)] max-w-sm sm:right-6"></div>';
}

function renderToastState() {
  const toastContainer = document.querySelector('#toast-container');

  if (!toastContainer) {
    return;
  }

  if (!currentToast) {
    toastContainer.innerHTML = '';
    return;
  }

  const toastStyle =
    currentToast.type === 'error'
      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200'
      : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200';

  toastContainer.innerHTML = `
    <div class="animate-slide-up rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg ${toastStyle}" role="status" aria-live="polite">
      ${currentToast.message}
    </div>
  `;
}

function setSubmitState(isLoading) {
  const submitButton = document.querySelector('#submit-button');
  const defaultLabel = editingTransactionId ? 'Update Transaksi' : 'Simpan Transaksi';

  if (!submitButton) {
    return;
  }

  submitButton.disabled = isLoading;
  submitButton.textContent = isLoading ? 'Menyimpan...' : defaultLabel;
  submitButton.className = isLoading
    ? 'min-h-11 w-full rounded-2xl bg-slate-400 px-5 py-2.5 text-sm font-semibold text-white shadow-sm sm:w-auto dark:bg-slate-700'
    : 'min-h-11 w-full rounded-2xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus:ring-offset-slate-900 sm:w-auto';
}

function resetEditMode() {
  editingTransactionId = null;
  renderFormState();
}

function renderFormState() {
  const currentFormSection = document.querySelector('[aria-labelledby="transaction-form-title"]');

  if (currentFormSection) {
    currentFormSection.outerHTML = renderTransactionForm();
    attachFormEvents();
  }
}

function fillTransactionForm(transactionData) {
  const form = document.querySelector('#transaction-form');
  form.elements.date.value = transactionData.date;
  form.elements.type.value = transactionData.type;
  form.elements.category.value = transactionData.category;
  form.elements.amount.value = transactionData.amount;
  form.elements.note.value = transactionData.note || '';
}

function focusTransactionForm() {
  const form = document.querySelector('#transaction-form');

  if (form) {
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    form.elements.date.focus();
  }
}

function handleEditTransaction(id) {
  const transactionData = transactions.find((transactionItem) => transactionItem.id === id);

  if (!transactionData) {
    return;
  }

  editingTransactionId = id;
  renderFormState();
  fillTransactionForm(transactionData);
  showToast('Mode edit aktif.', 'success');
  focusTransactionForm();
}

function openDeleteConfirmation(id) {
  const transactionData = transactions.find((transactionItem) => transactionItem.id === id);

  if (!transactionData) {
    return;
  }

  pendingDeleteTransactionId = id;
  renderConfirmationModalState();
}

function closeDeleteConfirmation() {
  pendingDeleteTransactionId = null;
  renderConfirmationModalState();
}

async function confirmDeleteTransaction() {
  if (!pendingDeleteTransactionId) {
    return;
  }

  const id = pendingDeleteTransactionId;
  pendingDeleteTransactionId = null;
  deletingTransactionId = id;
  renderConfirmationModalState();
  renderTransactionListState();

  try {
    await deleteTransaction(id);

    if (editingTransactionId === id) {
      resetEditMode();
    }

    showToast('Transaksi berhasil dihapus.', 'success');
    await loadTransactions();
  } catch (error) {
    transactionError = 'Terjadi kesalahan saat memuat data';
    showToast('Gagal menghapus transaksi.', 'error');
    renderTransactionListState();
  } finally {
    deletingTransactionId = null;
    renderTransactionListState();
  }
}

async function handleSubmitTransaction(event) {
  event.preventDefault();

  if (isSubmitting) {
    return;
  }

  const form = event.currentTarget;
  const transactionData = getTransactionFormData(form);
  const validationMessage = validateTransaction(transactionData);

  if (validationMessage) {
    showToast(validationMessage, 'error');
    return;
  }

  isSubmitting = true;
  setSubmitState(true);

  try {
    if (editingTransactionId) {
      await updateTransaction(editingTransactionId, transactionData);
      resetEditMode();
      showToast('Transaksi berhasil diperbarui.', 'success');
    } else {
      await createTransaction(transactionData);
      form.reset();
      showToast('Transaksi berhasil disimpan.', 'success');
    }

    form.reset();
    await loadTransactions();
  } catch (error) {
    showToast('Gagal menyimpan transaksi.', 'error');
  } finally {
    isSubmitting = false;
    setSubmitState(false);
  }
}

async function loadTransactions() {
  isLoadingTransactions = true;
  transactionError = '';
  renderTransactionListState();

  try {
    transactions = await fetchTransactions();
  } catch (error) {
    transactionError = 'Terjadi kesalahan saat memuat data';
  } finally {
    isLoadingTransactions = false;
    renderSummaryCardsState();
    renderTransactionListState();
  }
}

function renderTransactionList() {
  return `
    <section class="rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900" aria-labelledby="transaction-list-title">
      <div class="flex flex-col gap-2 border-b border-slate-200 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">Transaction List</p>
          <h2 id="transaction-list-title" class="mt-1 text-2xl font-semibold text-slate-950 dark:text-slate-50">Riwayat Transaksi</h2>
        </div>
        <p class="text-sm text-slate-500 dark:text-slate-400">${getFilteredTransactions().length} transaksi tampil</p>
      </div>

      <div id="transaction-list-content">
        ${renderTransactionListContent()}
      </div>
    </section>
  `;
}

function renderSkeletonList() {
  return `
    <div class="space-y-3 p-5 sm:p-6" aria-label="Memuat data transaksi">
      <div class="skeleton h-16 rounded-2xl"></div>
      <div class="skeleton h-16 rounded-2xl"></div>
      <div class="skeleton h-16 rounded-2xl"></div>
    </div>
  `;
}

function renderEmptyState() {
  return `
    <div class="flex flex-col items-center justify-center px-5 py-12 text-center">
      <div class="flex h-14 w-14 items-center justify-center rounded-3xl border border-slate-200 bg-slate-50 text-xl font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
        $
      </div>
      <p class="mt-4 text-sm font-semibold text-slate-950 dark:text-slate-50">Belum ada transaksi</p>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Tambahkan transaksi pertama Anda</p>
    </div>
  `;
}

function renderErrorState() {
  return `
    <div class="flex flex-col items-center justify-center px-5 py-12 text-center">
      <div class="flex h-14 w-14 items-center justify-center rounded-3xl border border-rose-200 bg-rose-50 text-xl font-semibold text-rose-600 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300">
        !
      </div>
      <p class="mt-4 text-sm font-semibold text-slate-950 dark:text-slate-50">Terjadi kesalahan saat memuat data</p>
      <button
        type="button"
        id="retry-load-button"
        class="mt-4 min-h-11 rounded-2xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus:ring-offset-slate-900"
      >
        Coba Lagi
      </button>
    </div>
  `;
}

function renderTransactionListContent() {
  if (isLoadingTransactions) {
    return renderSkeletonList();
  }

  if (transactionError) {
    return renderErrorState();
  }

  const filteredTransactions = getFilteredTransactions();

  if (!transactions.length || !filteredTransactions.length) {
    return renderEmptyState();
  }

  const transactionItems = filteredTransactions
    .map((transactionData) => {
      const isIncome = transactionData.type === 'income';
      const amountColor = isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400';
      const amountPrefix = isIncome ? '+' : '-';
      const typeLabel = isIncome ? 'Income' : 'Expense';
      const typeStyle = isIncome
        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
        : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300';

      return `
        <li class="grid gap-4 border-b border-slate-100 px-5 py-4 transition hover:bg-slate-50/80 dark:border-slate-800 dark:hover:bg-slate-800/60 md:grid-cols-[1.1fr_1fr_1fr_auto] md:items-center sm:px-6">
          <div>
            <p class="text-sm font-semibold text-slate-950 dark:text-slate-50">${formatDate(transactionData.date)}</p>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">${transactionData.note || '-'}</p>
          </div>
          <div class="flex items-center gap-2">
            <span class="rounded-full px-2.5 py-1 text-xs font-semibold ${typeStyle}">${typeLabel}</span>
            <p class="text-sm text-slate-700 dark:text-slate-300">${transactionData.category}</p>
          </div>
          <p class="text-sm font-semibold ${amountColor}">${amountPrefix} ${formatCurrency(Number(transactionData.amount))}</p>
          <div class="flex gap-2">
            <button
              type="button"
              data-edit-id="${transactionData.id}"
              class="min-h-11 rounded-2xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:ring-offset-slate-900"
            >
              Edit
            </button>
            <button
              type="button"
              data-delete-id="${transactionData.id}"
              class="min-h-11 rounded-2xl border border-rose-100 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950 dark:focus:ring-offset-slate-900"
            >
              ${deletingTransactionId === transactionData.id ? 'Menghapus...' : 'Hapus'}
            </button>
          </div>
        </li>
      `;
    })
    .join('');

  return `<ul>${transactionItems}</ul>`;
}

function renderConfirmationModal() {
  const transactionData = transactions.find((transactionItem) => transactionItem.id === pendingDeleteTransactionId);

  if (!transactionData) {
    return '';
  }

  return `
    <div class="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
      <div class="animate-scale-in w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-300">Konfirmasi Hapus</p>
            <h2 id="delete-modal-title" class="mt-2 text-xl font-semibold text-slate-950 dark:text-slate-50">Hapus transaksi ini?</h2>
          </div>
          <button
            type="button"
            id="close-delete-modal"
            class="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Tutup modal"
          >
            x
          </button>
        </div>

        <p class="mt-4 text-sm text-slate-600 dark:text-slate-300">
          Transaksi ${transactionData.category} sebesar ${formatCurrency(Number(transactionData.amount))} akan dihapus permanen.
        </p>

        <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            id="cancel-delete-button"
            class="min-h-11 rounded-2xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:ring-offset-slate-900"
          >
            Batal
          </button>
          <button
            type="button"
            id="confirm-delete-button"
            class="min-h-11 rounded-2xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 dark:bg-rose-500 dark:hover:bg-rose-400 dark:focus:ring-offset-slate-900"
          >
            Hapus
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderModalContainer() {
  return '<div id="modal-container"></div>';
}

function renderFloatingActionButton() {
  return `
    <button
      type="button"
      id="quick-add-button"
      class="fixed bottom-6 right-6 z-30 flex h-14 w-14 items-center justify-center rounded-3xl bg-indigo-600 text-2xl font-semibold text-white shadow-lg transition hover:scale-105 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus:ring-offset-slate-950"
      aria-label="Tambah transaksi cepat"
    >
      +
    </button>
  `;
}

function renderTransactionListState() {
  const transactionListContent = document.querySelector('#transaction-list-content');

  if (transactionListContent) {
    transactionListContent.innerHTML = renderTransactionListContent();
    attachTransactionListEvents();
    attachRetryEvent();
  }
}

function renderSummaryCardsState() {
  const summaryCards = document.querySelector('#summary-cards');

  if (summaryCards) {
    summaryCards.outerHTML = renderSummaryCards();
  }
}

function renderFilteredState() {
  renderSummaryCardsState();
  renderTransactionListState();
}

function renderHeaderState() {
  const header = document.querySelector('#app-header');

  if (header) {
    header.outerHTML = renderHeader();
    attachHeaderEvents();
  }
}

function renderFilterState() {
  const currentFilterSection = document.querySelector('[aria-labelledby="transaction-filter-title"]');

  if (currentFilterSection) {
    currentFilterSection.outerHTML = renderTransactionFilters();
    attachFilterEvents();
  }
}

function renderConfirmationModalState() {
  const modalContainer = document.querySelector('#modal-container');

  if (modalContainer) {
    modalContainer.innerHTML = renderConfirmationModal();
    attachModalEvents();
  }
}

function attachHeaderEvents() {
  document.querySelector('#theme-toggle').addEventListener('click', toggleTheme);
}

function attachFormEvents() {
  document
    .querySelector('#transaction-form')
    .addEventListener('submit', handleSubmitTransaction);

  document
    .querySelector('#cancel-edit-button')
    .addEventListener('click', resetEditMode);
}

function attachTransactionListEvents() {
  document.querySelectorAll('[data-edit-id]').forEach((editButton) => {
    editButton.addEventListener('click', () => {
      handleEditTransaction(editButton.dataset.editId);
    });
  });

  document.querySelectorAll('[data-delete-id]').forEach((deleteButton) => {
    deleteButton.addEventListener('click', () => {
      openDeleteConfirmation(deleteButton.dataset.deleteId);
    });
  });
}

function attachFilterEvents() {
  document.querySelector('#filter-date').addEventListener('change', (event) => {
    filters = {
      ...filters,
      date: event.target.value,
    };
    renderFilteredState();
  });

  document.querySelector('#filter-month').addEventListener('change', (event) => {
    filters = {
      ...filters,
      month: event.target.value,
    };
    renderFilteredState();
  });

  document.querySelector('#clear-filter-button').addEventListener('click', () => {
    filters = {
      date: '',
      month: '',
    };
    renderFilterState();
    renderFilteredState();
  });
}

function attachModalEvents() {
  const closeButton = document.querySelector('#close-delete-modal');
  const cancelButton = document.querySelector('#cancel-delete-button');
  const confirmButton = document.querySelector('#confirm-delete-button');

  if (closeButton) {
    closeButton.addEventListener('click', closeDeleteConfirmation);
  }

  if (cancelButton) {
    cancelButton.addEventListener('click', closeDeleteConfirmation);
  }

  if (confirmButton) {
    confirmButton.addEventListener('click', confirmDeleteTransaction);
  }
}

function attachRetryEvent() {
  const retryButton = document.querySelector('#retry-load-button');

  if (retryButton) {
    retryButton.addEventListener('click', loadTransactions);
  }
}

function attachFloatingActionButtonEvent() {
  document.querySelector('#quick-add-button').addEventListener('click', () => {
    if (editingTransactionId) {
      resetEditMode();
    }

    focusTransactionForm();
  });
}

function attachGlobalEvents() {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && pendingDeleteTransactionId) {
      closeDeleteConfirmation();
    }
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (themeState === 'system') {
      applyTheme();
    }
  });
}

function renderApp() {
  app.innerHTML = `
    ${renderHeader()}
    <main class="min-h-screen bg-slate-50 px-4 py-6 font-sans text-slate-950 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-50 sm:px-6 lg:px-8">
      <div class="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
        <div class="flex flex-col gap-6">
          ${renderSummaryCards()}
          ${renderTransactionFilters()}
          ${renderTransactionList()}
        </div>

        <aside class="lg:sticky lg:top-24">
          ${renderTransactionForm()}
        </aside>
      </div>
      <div class="h-24"></div>
    </main>
    ${renderFloatingActionButton()}
    ${renderToastContainer()}
    ${renderModalContainer()}
  `;

  attachHeaderEvents();
  attachFormEvents();
  attachFilterEvents();
  attachTransactionListEvents();
  attachRetryEvent();
  attachFloatingActionButtonEvent();
}

applyTheme();
renderApp();
attachGlobalEvents();
loadTransactions();
