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

function ZoomablePhoto({ src, className, alt }: { src: string; className: string; alt: string }) {
  const [zoomed, setZoomed] = React.useState(false);
  return (
    <img
      src={src}
      alt={alt}
      className={`${className}${zoomed ? " photo-zoomed" : ""}`}
      onClick={() => setZoomed(!zoomed)}
      style={{ cursor: "pointer" }}
    />
  );
}

const ACC_STATUS_LABEL: Record<string, string> = { active: "Активна", expired: "Истекла", revoked: "Отозвана" };
const ACC_STATUS_CLASS: Record<string, string> = { active: "accreditation-status-active", expired: "accreditation-status-expired", revoked: "accreditation-status-revoked" };
const ACC_STATUS_BG_CLASS: Record<string, string> = { active: "acc-badge-active", expired: "acc-badge-expired", revoked: "acc-badge-revoked" };

function AccreditationBadge({ acc }: { acc: AccreditationInfo | null }) {
  if (!acc) return (
    <div className="accreditation-none">
      Статус аккредитации: не выдана
    </div>
  );
  const statusClass = ACC_STATUS_CLASS[acc.status] ?? "";
  const bgClass = ACC_STATUS_BG_CLASS[acc.status] ?? "acc-badge-none";
  const label = ACC_STATUS_LABEL[acc.status] ?? acc.status;
  const from = new Date(acc.valid_from + "T00:00:00").toLocaleDateString("ru-RU");
  const until = acc.valid_until ? new Date(acc.valid_until + "T00:00:00").toLocaleDateString("ru-RU") : "бессрочно";
  return (
    <div className={`accreditation-badge ${bgClass}`}>
      <span className={statusClass}>Статус аккредитации: {label}</span>
      <span className={`accreditation-dates ${statusClass}`}>{from} — {until}</span>
      {acc.document_number && <span className="accreditation-doc">№ {acc.document_number}</span>}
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
        showBackButton={false}
        unreadNotifications={unreadNotifications}
      />

      {error && <div className="global-error">{error}</div>}

      {loading && <p className="empty-state-text">Загружаем вашу карточку...</p>}

      {!loading && card && (
        <section className="athletes-section">
          <div className="profile-card">
            {photoUrl(card.photo_path) ? (
              <ZoomablePhoto
                src={photoUrl(card.photo_path)}
                className="profile-photo"
                alt="Моя фотография"
              />
            ) : (
              <div className="profile-avatar">
                {card.first_name.charAt(0)}
              </div>
            )}

            <p className="eyebrow">МОЯ КАРТОЧКА</p>
            <p className="profile-id">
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
              <div className="accreditation-section">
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
                      <strong className="competition-title">{item.tournament_name}</strong>
                      <div className="competition-tags">
                        <span className="competition-tag-year">
                          {item.year} год
                        </span>
                        {item.placement && (
                          <span className="competition-tag-placement">
                            {item.placement} место
                          </span>
                        )}
                        {item.weight_category && (
                          <span className="competition-tag-weight">
                            {item.weight_category} кг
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
