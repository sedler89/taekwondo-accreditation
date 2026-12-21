import React from "react";

type PaginatedProps<T> = {
  items: T[];
  initialLimit?: number;
  pageSize?: number;
  renderItem: (item: T, index: number) => React.ReactNode;
  emptyMessage?: string;
  onDeleteHistory?: (itemsToDelete: T[]) => Promise<void>;
  getIsHistoryItem?: (item: T) => boolean;
  getSearchText?: (item: T) => string; // для поиска в модальном окне
  modalTitle?: string;
};

/**
 * Универсальный компонент пагинации:
 * - Показывает первые `initialLimit` элементов по умолчанию
 * - Кнопка "Показать все" открывает модальное окно с полным списком
 * - В модальном окне — пагинация по `pageSize` элементов на странице
 */
function Paginated<T>({
  items,
  initialLimit = 3,
  pageSize = 10,
  renderItem,
  emptyMessage = "Нет данных",
  onDeleteHistory,
  getIsHistoryItem,
  getSearchText,
  modalTitle,
}: PaginatedProps<T>) {
  const [showModal, setShowModal] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const visibleItems = items.slice(0, initialLimit);
  const hasMore = items.length > initialLimit;

  const filteredItems = getSearchText && searchQuery.trim()
    ? items.filter((item) =>
        getSearchText(item).toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : items;

  const totalPages = Math.ceil(filteredItems.length / pageSize);
  const paginatedItems = filteredItems.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const historyItems = getIsHistoryItem ? items.filter(getIsHistoryItem) : [];
  const hasHistory = historyItems.length > 0;

  const handleDeleteHistory = async () => {
    if (!onDeleteHistory) return;
    setIsDeleting(true);
    try {
      await onDeleteHistory(historyItems);
      setShowModal(false);
    } finally {
      setIsDeleting(false);
    }
  };

  if (items.length === 0) {
    return <p style={{ color: "#94A3B8", textAlign: "center" }}>{emptyMessage}</p>;
  }

  return (
    <>
      {/* Основной список (первые N элементов) */}
      <div style={{ display: "grid", gap: "1rem" }}>
        {visibleItems.map((item, index) => (
          <React.Fragment key={index}>{renderItem(item, index)}</React.Fragment>
        ))}
      </div>

      {/* Кнопка "Показать все" и кнопка "Очистить историю" (если записей <= initialLimit) */}
      <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
        {hasMore && (
          <button
            onClick={() => {
              setShowModal(true);
              setCurrentPage(1);
              setSearchQuery("");
            }}
            style={{
              flex: 1,
              padding: "0.75rem 1.5rem",
              background: "#1E293B",
              color: "#38BDF8",
              border: "1px solid #334155",
              borderRadius: "8px",
              cursor: "pointer",
              fontSize: "0.875rem",
              fontWeight: 600,
            }}
          >
            Показать все ({items.length})
          </button>
        )}
        {/* Кнопка очистки снаружи модального окна — видна всегда когда есть история */}
        {hasHistory && onDeleteHistory && (
          <button
            onClick={handleDeleteHistory}
            disabled={isDeleting}
            style={{
              padding: "0.75rem 1.5rem",
              background: "#1E293B",
              color: "#F87171",
              border: "1px solid #7f1d1d",
              borderRadius: "8px",
              cursor: isDeleting ? "not-allowed" : "pointer",
              fontSize: "0.875rem",
              fontWeight: 600,
              opacity: isDeleting ? 0.6 : 1,
              whiteSpace: "nowrap",
            }}
          >
            {isDeleting ? "Удаляем..." : `🗑️ Очистить историю (${historyItems.length})`}
          </button>
        )}
      </div>

      {/* Модальное окно с полным списком */}
      {showModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "2rem",
          }}
          onClick={() => setShowModal(false)}
        >
          <div
            style={{
              background: "#0F172A",
              border: "1px solid #334155",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "900px",
              maxHeight: "90vh",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Заголовок */}
            <div
              style={{
                padding: "1.5rem",
                borderBottom: "1px solid #334155",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: getSearchText ? "1rem" : "0" }}>
                <h2 style={{ margin: 0, color: "#F8FAFC", fontSize: "1.25rem" }}>
                  {modalTitle || "Все записи"} ({filteredItems.length}{searchQuery ? ` из ${items.length}` : ""})
                </h2>
                <button
                  onClick={() => setShowModal(false)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#94A3B8",
                    fontSize: "1.5rem",
                    cursor: "pointer",
                    padding: "0.25rem 0.5rem",
                    flexShrink: 0,
                  }}
                >
                  ✕
                </button>
              </div>
              {getSearchText && (
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Поиск по названию, году, месту, весу..."
                  autoFocus
                  style={{
                    width: "100%",
                    padding: "0.5rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid #334155",
                    background: "#1E293B",
                    color: "#F8FAFC",
                    fontSize: "0.9rem",
                    boxSizing: "border-box",
                  }}
                />
              )}
            </div>

            {/* Контент */}
            <div
              style={{
                padding: "1.5rem",
                overflowY: "auto",
                flex: 1,
              }}
            >
              {paginatedItems.length === 0 ? (
                <p style={{ color: "#94A3B8", textAlign: "center", padding: "2rem 0" }}>
                  {searchQuery ? `Ничего не найдено по запросу "${searchQuery}"` : emptyMessage}
                </p>
              ) : (
                <div style={{ display: "grid", gap: "1rem" }}>
                  {paginatedItems.map((item, index) => (
                    <React.Fragment key={(currentPage - 1) * pageSize + index}>
                      {renderItem(item, (currentPage - 1) * pageSize + index)}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            {/* Пагинация */}
            {totalPages > 1 && (
              <div
                style={{
                  padding: "1rem 1.5rem",
                  borderTop: "1px solid #334155",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.5rem",
                }}
              >
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  style={{
                    padding: "0.5rem 1rem",
                    background: currentPage === 1 ? "#1E293B" : "#334155",
                    color: currentPage === 1 ? "#64748B" : "#F8FAFC",
                    border: "none",
                    borderRadius: "6px",
                    cursor: currentPage === 1 ? "not-allowed" : "pointer",
                    fontSize: "0.875rem",
                  }}
                >
                  ← Назад
                </button>

                <span style={{ color: "#94A3B8", fontSize: "0.875rem", padding: "0 1rem" }}>
                  Страница {currentPage} из {totalPages}
                </span>

                <button
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  style={{
                    padding: "0.5rem 1rem",
                    background: currentPage === totalPages ? "#1E293B" : "#334155",
                    color: currentPage === totalPages ? "#64748B" : "#F8FAFC",
                    border: "none",
                    borderRadius: "6px",
                    cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                    fontSize: "0.875rem",
                  }}
                >
                  Вперёд →
                </button>
              </div>
            )}

            {/* Кнопка "Удалить историю" */}
            {hasHistory && onDeleteHistory && (
              <div
                style={{
                  padding: "1rem 1.5rem",
                  borderTop: "1px solid #334155",
                  display: "flex",
                  flexDirection: "column",
                  gap: "1rem",
                }}
              >
                <div
                  style={{
                    padding: "0.75rem",
                    background: "#1E293B",
                    border: "1px solid #334155",
                    borderRadius: "6px",
                    fontSize: "0.75rem",
                    color: "#94A3B8",
                    lineHeight: "1.5",
                  }}
                >
                  <p style={{ margin: "0 0 0.5rem 0", fontWeight: 600, color: "#CBD5E1" }}>
                    ℹ️ Что будет удалено:
                  </p>
                  <ul style={{ margin: "0.5rem 0 0 0", paddingLeft: "1.25rem" }}>
                    <li>Завершённые заявки на архивирование</li>
                    <li>Завершённые заявки на присоединение</li>
                  </ul>
                  <p style={{ margin: "0.5rem 0 0 0", fontWeight: 600, color: "#CBD5E1" }}>
                    Что останется (не удаляется):
                  </p>
                  <ul style={{ margin: "0.5rem 0 0 0", paddingLeft: "1.25rem" }}>
                    <li>Версии спортсменов — это аудит и историческая информация</li>
                  </ul>
                </div>

                <button
                  onClick={handleDeleteHistory}
                  disabled={isDeleting}
                  style={{
                    padding: "0.75rem 1.5rem",
                    background: "#DC2626",
                    color: "#F8FAFC",
                    border: "none",
                    borderRadius: "6px",
                    cursor: isDeleting ? "not-allowed" : "pointer",
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    opacity: isDeleting ? 0.6 : 1,
                  }}
                >
                  {isDeleting ? "Удаляем..." : `Удалить историю (${historyItems.length})`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default Paginated;
