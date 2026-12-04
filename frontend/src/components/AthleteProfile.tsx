import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders } from "../api";
import Paginated from "./Paginated";
import TopBar from "./TopBar";

type Competition = {
  id: number;
  tournament_name: string;
  year: number;
  placement: string | null;
  weight_category: string | null;
};

type AthleteCard = {
  id: number;
  current_version_id: number;
  version_number: number;
  status: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  birth_date: string;
  gender: string;
  sport_rank: string | null;
  belt: string;
  photo_path: string;
  coach_name?: string | null;
  club_name?: string | null;
  competitions: Competition[];
};

type AccreditationInfo = {
  id: number;
  status: string;
  valid_from: string;
  valid_until: string | null;
  document_number: string | null;
};

const ACC_STATUS_LABEL: Record<string, string> = { active: "Активна", expired: "Истекла", revoked: "Отозвана" };
const ACC_STATUS_COLOR: Record<string, string> = { active: "#23784d", expired: "#b55a00", revoked: "#a82032" };
const ACC_STATUS_BG: Record<string, string> = { active: "#e8f1e9", expired: "#fdf3e8", revoked: "#fae9eb" };

function AccreditationBadge({ acc }: { acc: AccreditationInfo | null }) {
  if (!acc) return (
    <div style={{ padding: "10px 14px", background: "#f5f8f5", border: "1px solid #e4ece5", borderRadius: "9px", color: "#7c867e", fontSize: "0.9rem" }}>
      Аккредитация не выдана
    </div>
  );
  const color = ACC_STATUS_COLOR[acc.status] ?? "#465149";
  const bg = ACC_STATUS_BG[acc.status] ?? "#f5f8f5";
  const label = ACC_STATUS_LABEL[acc.status] ?? acc.status;
  const from = new Date(acc.valid_from + "T00:00:00").toLocaleDateString("ru-RU");
  const until = acc.valid_until ? new Date(acc.valid_until + "T00:00:00").toLocaleDateString("ru-RU") : "бессрочно";
  return (
    <div style={{ padding: "10px 14px", background: bg, border: `1px solid ${color}`, borderRadius: "9px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" }}>
      <span style={{ color, fontWeight: 700 }}>🪪 Аккредитация: {label}</span>
      <span style={{ color, fontSize: "0.9rem" }}>{from} — {until}</span>
      {acc.document_number && <span style={{ color: "#7c867e", fontSize: "0.85rem" }}>№ {acc.document_number}</span>}
    </div>
  );
}

function AthleteProfile() {
  const { user, logout } = useAuth();
  const { unreadNotifications } = useNotifications();
  const navigate = useNavigate();
  const [card, setCard] = React.useState<AthleteCard | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [accreditation, setAccreditation] = React.useState<AccreditationInfo | null | undefined>(undefined);

  React.useEffect(() => {
    async function loadCard() {
      setLoading(true);
      setError("");

      try {
        const headers = authHeaders();
        const response = await fetch(`${getBaseUrl()}/api/v1/users/me/athlete-card`, { headers });

        if (!response.ok) throw new Error("Не удалось загрузить карточку");

        const data: AthleteCard = await response.json();
        setCard(data);

        // Загружаем аккредитацию
        try {
          const accRes = await fetch(`${getBaseUrl()}/api/v1/accreditation/${data.id}`, { headers });
          if (accRes.ok) {
            const accData: AccreditationInfo[] = await accRes.json();
            setAccreditation(accData.length > 0 ? accData[0] : null);
          } else {
            setAccreditation(null);
          }
        } catch {
          setAccreditation(null);
        }
      } catch (err) {
        setError("Не удалось загрузить вашу карточку.");
      } finally {
        setLoading(false);
      }
    }

    loadCard();
  }, []);

  return (
    <main className="shell">
      <TopBar
        title="Моя карточка"
        subtitle="Taekwondo · World Taekwondo"
        showBackButton={false}
        unreadNotifications={unreadNotifications}
      />

      {error && <div className="global-error">{error}</div>}

      {loading && <p style={{ padding: '2rem', textAlign: 'center' }}>Загружаем вашу карточку...</p>}

      {!loading && card && (
        <section className="athletes-section">
          <div className="profile-card" style={{ position: "relative" }}>
            {photoUrl(card.photo_path) ? (
              <img
                className="profile-photo"
                src={photoUrl(card.photo_path)}
                alt="Моя фотография"
              />
            ) : (
              <div className="profile-avatar">
                {card.first_name.charAt(0)}
              </div>
            )}

            <p className="eyebrow">МОЯ КАРТОЧКА</p>
            <p style={{
              position: "absolute",
              top: "1rem",
              right: "1rem",
              fontSize: "0.75rem",
              color: "#64748B",
              fontFamily: "monospace"
            }}>
              ID: {card.id}
            </p>
            <h2>
              {card.last_name} {card.first_name} {card.middle_name || ""}
            </h2>

            <div className="profile-details">
              <div>
                <small>Дата рождения</small>
                <strong>
                  {new Date(`${card.birth_date}T00:00:00`).toLocaleDateString("ru-RU")}
                </strong>
              </div>
              <div>
                <small>Пол</small>
                <strong>
                  {card.gender === "male" ? "Мужской" : "Женский"}
                </strong>
              </div>
              <div>
                <small>Пояс</small>
                <strong>{card.belt}</strong>
              </div>
              <div>
                <small>Спортивный разряд</small>
                <strong>{card.sport_rank || "Не указан"}</strong>
              </div>
              {card.coach_name && (
                <div>
                  <small>Тренер</small>
                  <strong>{card.coach_name}</strong>
                </div>
              )}
              {card.club_name && (
                <div>
                  <small>Клуб</small>
                  <strong>{card.club_name}</strong>
                </div>
              )}
            </div>

            {/* Аккредитация */}
            {accreditation !== undefined && (
              <div style={{ marginBottom: "1rem" }}>
                <small style={{ display: "block", marginBottom: "0.4rem", color: "#64748B", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Аккредитация</small>
                <AccreditationBadge acc={accreditation} />
              </div>
            )}

            <div className="competition-section">
              <div className="competition-heading">
                <h3>История выступлений</h3>
              </div>

              <Paginated
                items={card.competitions}
                initialLimit={3}
                pageSize={10}
                emptyMessage="Пока нет записей о соревнованиях."
                modalTitle="История выступлений"
                getSearchText={(item) => [
                  item.tournament_name,
                  String(item.year),
                  item.placement ? `${item.placement} место` : "",
                  item.weight_category ? `${item.weight_category} кг` : "",
                ].join(" ")}
                renderItem={(item) => (
                  <article className="competition-card">
                    <div className="competition-card-content">
                      <strong style={{ display: "block", marginBottom: "0.75rem" }}>{item.tournament_name}</strong>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                        <span style={{
                          background: "#e8f1e9",
                          border: "1px solid #b6d4b8",
                          borderRadius: "4px",
                          padding: "0.2rem 0.5rem",
                          color: "#2d6a35",
                          fontSize: "0.8rem",
                        }}>
                          📅 {item.year} год
                        </span>
                        {item.placement && (
                          <span style={{
                            background: "#fef9c3",
                            border: "1px solid #fde047",
                            borderRadius: "4px",
                            padding: "0.2rem 0.5rem",
                            color: "#854d0e",
                            fontSize: "0.8rem",
                            fontWeight: 700,
                          }}>
                            🏆 {item.placement} место
                          </span>
                        )}
                        {item.weight_category && (
                          <span style={{
                            background: "#e8f1e9",
                            border: "1px solid #b6d4b8",
                            borderRadius: "4px",
                            padding: "0.2rem 0.5rem",
                            color: "#2d6a35",
                            fontSize: "0.8rem",
                          }}>
                            ⚖️ {item.weight_category} кг
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                )}
              />
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default AthleteProfile;
