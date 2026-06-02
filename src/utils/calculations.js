export function calculateIncome(transactions) {
  return transactions
    .filter((transactionData) => transactionData.type === 'income')
    .reduce((totalIncome, transactionData) => totalIncome + Number(transactionData.amount), 0);
}

export function calculateExpense(transactions) {
  return transactions
    .filter((transactionData) => transactionData.type === 'expense')
    .reduce((totalExpense, transactionData) => totalExpense + Number(transactionData.amount), 0);
}

export function calculateBalance(totalIncome, totalExpense) {
  return totalIncome - totalExpense;
}
