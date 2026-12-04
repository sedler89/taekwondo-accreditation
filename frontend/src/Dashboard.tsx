import CropPhoto from "./CropPhoto";
import Badge from "./components/Badge";
import TopBar from "./components/TopBar";
import PromptDialog from "./components/PromptDialog";
import ConfirmDialog from "./components/ConfirmDialog";
import Paginated from "./components/Paginated";
import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";
import { useNotifications } from "./contexts/NotificationContext";
import { useToast } from "./contexts/ToastContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders, removeFromAllSearchHistories } from "./api";

type Athlete = {
  id: number;
  current_version_id: number | null;
  last_name: string | null;
  first_name: string | null;
  middle_name: string | null;
  birth_date: string | null;
  gender: string | null;
  sport_rank: string | null;
  belt: string | null;
  photo_path: string | null;
  created_by_id: number;
  coach_name?: string;
};

type Competition = {
  id: number;
  tournament_name: string;
  year: number;
  placement: string | null;
  weight_category: string | null;
};

type AthleteVersion = {
  id: number;
  athlete_id: number;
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
  moderation_comment: string | null;
  moderated_by_id: number | null;
  moderated_at: string | null;
  created_at: string;
};

type AthleteDetail = Omit<Athlete, "last_name" | "first_name" | "birth_date" | "gender" | "belt" | "photo_path"> & {
  last_name: string;
  first_name: string;
  birth_date: string;
  gender: string;
  belt: string;
  photo_path: string;
  version_number?: number;
  status?: string;
  competitions: Competition[];
};

type AthleteForm = {
  last_name: string;
  first_name: string;
  middle_name: string;
  birth_date: string;
  gender: string;
  sport_rank: string;
  belt: string;
  username: string;
  password: string;
  role: string;
  coach_id: string;
  description: string;
};

const emptyForm: AthleteForm = {
  last_name: "",
  first_name: "",
  middle_name: "",
  birth_date: "",
  gender: "male",
  sport_rank: "",
  belt: "Белый пояс",
  username: "",
  password: "",
  role: "athlete",
  coach_id: "",
  description: "",
};

const belts = [
  "Белый пояс",
  "Жёлтый пояс",
  "Жёлто-зелёный пояс",
  "Зелёный пояс",
  "Зелёно-синий пояс",
  "Синий пояс",
  "Сине-красный пояс",
  "Красный пояс",
  "Красно-чёрный пояс",
  "Чёрный пояс",
];

function Dashboard() {
  const { user, logout } = useAuth();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const isCoach = user?.role === 'coach';

  const [cropImage, setCropImage] = React.useState("");
  const [athletes, setAthletes] = React.useState<Athlete[]>([]);
  const [coaches, setCoaches] = React.useState<{ id: number; last_name: string; first_name: string }[]>([]);
  const [clubs, setClubs] = React.useState<{ id: number; name: string }[]>([]);
  const [selected, setSelected] = React.useState<AthleteDetail | null>(null);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [form, setForm] = React.useState<AthleteForm>(emptyForm);
  const [photo, setPhoto] = React.useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = React.useState("");
  const [deleteConfirm, setDeleteConfirm] = React.useState(false);
  const [archiveDialogOpen, setArchiveDialogOpen] = React.useState(false);
  const [competitionFormOpen, setCompetitionFormOpen] = React.useState(false);
const [editingCompetitionId, setEditingCompetitionId] = React.useState<number | null>(null);
const [competitionSaving, setCompetitionSaving] = React.useState(false);
const [competitionError, setCompetitionError] = React.useState("");
const [competitionDeleteId, setCompetitionDeleteId] = React.useState<number | null>(null);
const [versions, setVersions] = React.useState<AthleteVersion[]>([]);
const [versionsOpen, setVersionsOpen] = React.useState(false);
const [versionsLoading, setVersionsLoading] = React.useState(false);

// Вкладки для тренера
const [coachTab, setCoachTab] = React.useState<"athletes" | "requests" | "archive" | "accounts" | "export" | "create" | null>(null);

// Счётчики уведомлений
const [pendingModeration, setPendingModeration] = React.useState(0);
const [pendingPasswordReset, setPendingPasswordReset] = React.useState(0);
const [pendingDeletionRequests, setPendingDeletionRequests] = React.useState(0);
const [pendingCoachRequests, setPendingCoachRequests] = React.useState(0);
const [pendingMyRequests, setPendingMyRequests] = React.useState(0);

const [competitionForm, setCompetitionForm] = React.useState({
  tournament_name: "",
  year: new Date().getFullYear(),
  placement: "",
  weight_category: "",
});

  React.useEffect(() => {
    const controller = new AbortController();

    async function loadAthletes() {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("q", search.trim());

        const headers = authHeaders();

        const response = await fetch(
          `${getBaseUrl()}/api/v1/athletes?${params.toString()}`,
          { signal: controller.signal, headers }
        );

        if (!response.ok) throw new Error("Ошибка загрузки списка");

        const data: Athlete[] = await response.json();

        // Загружаем имена тренеров для каждого спортсмена
        const athletesWithCoaches = await Promise.all(
          data.map(async (athlete) => {
            try {
              const coachRes = await fetch(`${getBaseUrl()}/api/v1/users/${athlete.created_by_id}`, { headers });
              if (coachRes.ok) {
                const coach = await coachRes.json();
                return { ...athlete, coach_name: `${coach.last_name} ${coach.first_name}` };
              }
            } catch {}
            return athlete;
          })
        );

        setAthletes(athletesWithCoaches);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError("Не удалось загрузить спортсменов. Проверьте работу сервера.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadAthletes();
    return () => controller.abort();
  }, [search]);

  // Проверка localStorage для автоматического открытия спортсмена
  React.useEffect(() => {
    const athleteIdToOpen = localStorage.getItem("openAthleteId");
    if (athleteIdToOpen) {
      localStorage.removeItem("openAthleteId");
      openAthlete(Number(athleteIdToOpen));
    }
  }, [athletes]);

  // Загрузка счётчиков уведомлений
  React.useEffect(() => {
    async function loadNotificationCounts() {
      try {
        const headers = authHeaders();

        // Для admin загружаем все счётчики и список тренеров
        if (isAdmin) {
          // Модерация
          const moderationRes = await fetch(`${getBaseUrl()}/api/v1/moderation/pending`, { headers });
          if (moderationRes.ok) {
            const data = await moderationRes.json();
            setPendingModeration(data.length);
          }

          // Восстановление паролей
          const passwordResetRes = await fetch(`${getBaseUrl()}/api/v1/password-reset-requests`, { headers });
          if (passwordResetRes.ok) {
            const data = await passwordResetRes.json();
            setPendingPasswordReset(data.filter((r: any) => r.status === "pending").length);
          }

          // Архивирование
          const deletionRes = await fetch(`${getBaseUrl()}/api/v1/deletion-requests`, { headers });
          if (deletionRes.ok) {
            const data = await deletionRes.json();
            setPendingDeletionRequests(data.filter((r: any) => r.status === "pending").length);
          }

          // Заявки тренеров
          const coachReqRes = await fetch(`${getBaseUrl()}/api/v1/coach-requests`, { headers });
          if (coachReqRes.ok) {
            const data = await coachReqRes.json();
            setPendingCoachRequests(data.filter((r: any) => r.status === "pending").length);
          }

          // Загружаем список тренеров для dropdown
          const coachesRes = await fetch(`${getBaseUrl()}/api/v1/users`, { headers });
          if (coachesRes.ok) {
            const allUsers = await coachesRes.json();
            // Фильтруем только тренеров
            const coachList = allUsers.filter((u: any) => u.role === 'coach');
            setCoaches(coachList);
          }

          // Загружаем список клубов для создания тренера
          const clubsRes = await fetch(`${getBaseUrl()}/api/v1/clubs`, { headers });
          if (clubsRes.ok) {
            const clubsList = await clubsRes.json();
            setClubs(clubsList);
          }
        }

        // Уведомления загружаются глобально через NotificationProvider
      } catch (err) {
        // Игнорируем ошибки загрузки счётчиков
      }

      // Для тренера загружаем счётчик активных заявок
      if (isCoach) {
        try {
          const headers = authHeaders();

          // Версии спортсменов (pending)
          const versionsRes = await fetch(`${getBaseUrl()}/api/v1/my-athlete-versions`, { headers });
          if (versionsRes.ok) {
            const data = await versionsRes.json();
            const pendingCount = data.filter((v: any) => v.status === "pending").length;

            // Заявки на архивирование (pending)
            const deletionRes = await fetch(`${getBaseUrl()}/api/v1/deletion-requests`, { headers });
            if (deletionRes.ok) {
              const deletions = await deletionRes.json();
              const deletionPendingCount = deletions.filter((r: any) => r.status === "pending").length;

              setPendingMyRequests(pendingCount + deletionPendingCount);
            }
          }
        } catch (err) {
          // Игнорируем ошибки
        }
      }
    }

    loadNotificationCounts();
    // Обновляем каждые 30 секунд
    const interval = setInterval(loadNotificationCounts, 30000);
    return () => clearInterval(interval);
  }, [isAdmin]);

  async function openAthlete(id: number) {
    setError("");
    setDeleteConfirm(false);
    setVersions([]);
    setVersionsOpen(false);

    try {
      const headers = authHeaders();

      const response = await fetch(`${getBaseUrl()}/api/v1/athletes/${id}`, { headers });
      if (!response.ok) throw new Error();

      const data: AthleteDetail = await response.json();

      // Загружаем имя тренера
      if (data.created_by_id) {
        try {
          const coachRes = await fetch(`${getBaseUrl()}/api/v1/users/${data.created_by_id}`, { headers });
          if (coachRes.ok) {
            const coach = await coachRes.json();
            data.coach_name = `${coach.last_name} ${coach.first_name}`;
          }
        } catch {}
      }

      setSelected(data);
    } catch {
      setError("Не удалось загрузить карточку спортсмена.");
    }
  }

  async function toggleVersions() {
    if (versionsOpen) {
      setVersionsOpen(false);
      return;
    }

    if (!selected) return;

    setVersionsOpen(true);

    if (versions.length > 0) return;

    setVersionsLoading(true);
    try {
      const response = await fetch(
        `${getBaseUrl()}/api/v1/athletes/${selected.id}/versions`,
        { headers: authHeaders() }
      );
      if (!response.ok) throw new Error();
      setVersions(await response.json());
    } catch {
      setError("Не удалось загрузить историю версий.");
    } finally {
      setVersionsLoading(false);
    }
  }

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setPhoto(null);
    setPhotoPreview("");
    setError("");
    setModalOpen(true);
  }

  // Автогенерация логина из ФИО (транслит)
  function generateUsername(lastName: string, firstName: string): string {
    const translitMap: { [key: string]: string } = {
      'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo',
      'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
      'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
      'ф': 'f', 'х': 'h', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'sch', 'ъ': '',
      'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya'
    };

    const translit = (str: string) =>
      str.toLowerCase().split('').map(c => translitMap[c] || c).join('');

    const lastTranslit = translit(lastName.trim());
    const firstTranslit = translit(firstName.trim());

    return `${lastTranslit}_${firstTranslit.charAt(0)}`.replace(/[^a-z_]/g, '');
  }

  // Автогенерация пароля
  function generatePassword(): string {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let password = '';
    for (let i = 0; i < 8; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  }

  function openEditForm(athlete: AthleteDetail) {
    setEditingId(athlete.id);
    setForm({
      last_name: athlete.last_name,
      first_name: athlete.first_name,
      middle_name: athlete.middle_name || "",
      birth_date: athlete.birth_date,
      gender: athlete.gender,
      sport_rank: athlete.sport_rank || "",
      belt: athlete.belt,
      username: "",
      password: "",
      role: "athlete",
      coach_id: String(athlete.created_by_id || ""),
      description: "",
    });
    setPhoto(null);
    setPhotoPreview(photoUrl(athlete.photo_path));
    setError("");
    setModalOpen(true);
  }

  function updateField(
    field: keyof AthleteForm,
    value: string
  ) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function saveAthlete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    // Фото обязательно только для спортсменов
    if (!editingId && !photo && form.role === "athlete") {
      setError("Для спортсмена необходимо выбрать фотографию.");
      return;
    }

    // Проверка уникальности логина при создании
    if (!editingId) {
      try {
        const headers = authHeaders();
        const usersResponse = await fetch(`${getBaseUrl()}/api/v1/users`, { headers });
        if (usersResponse.ok) {
          const users = await usersResponse.json();
          const loginExists = users.some((u: any) => u.username === form.username);
          if (loginExists) {
            setError(`Пользователь с логином "${form.username}" уже существует. Измените фамилию или имя.`);
            return;
          }
        }
      } catch {
        // Если не удалось проверить — продолжаем, backend сам вернет ошибку
      }
    }

    setSaving(true);

    try {
      // Если создаём тренера или админа — используем /api/v1/auth/register с FormData
      if (!editingId && (form.role === "coach" || form.role === "admin")) {
        const headers = authHeaders();
        const data = new FormData();

        data.append("username", form.username);
        data.append("password", form.password);
        data.append("last_name", form.last_name);
        data.append("first_name", form.first_name);
        data.append("middle_name", form.middle_name || "");
        data.append("role", form.role);
        data.append("club_id", form.coach_id || "");
        data.append("birth_date", form.birth_date || "");
        data.append("gender", form.gender || "");
        data.append("belt", form.belt || "");
        data.append("sport_rank", form.sport_rank || "");
        data.append("description", form.description || "");

        if (photo) data.append("photo", photo);

        const response = await fetch(`${getBaseUrl()}/api/v1/auth/register`, {
          method: "POST",
          headers,
          body: data,
        });

        if (!response.ok) {
          const result = await response.json().catch(() => null);
          throw new Error(result?.detail || "Не удалось создать аккаунт.");
        }

        setModalOpen(false);
        setPhoto(null);
        setPhotoPreview("");
        showToast(`Аккаунт ${form.role === "coach" ? "тренера" : "администратора"} успешно создан.`);
        return;
      }

      // Для спортсменов используем /api/v1/athletes
      const data = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        // Пропускаем пустой coach_id и пустую роль (они нужны только для frontend логики)
        if (key === "role") return;
        if (key === "coach_id" && (!value || value === "" || value === "0")) return;

        // При редактировании не отправляем username и password (они не обрабатываются backend)
        if (editingId && (key === "username" || key === "password")) return;

        data.append(key, value);
      });

      if (photo) data.append("photo", photo);

      const url = editingId
        ? `${getBaseUrl()}/api/v1/athletes/${editingId}`
        : `${getBaseUrl()}/api/v1/athletes`;

      console.log("Отправка данных:", { editingId, url, formData: Object.fromEntries(data.entries()) });

      const headers = authHeaders();

      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        body: data,
        headers,
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.detail || "Не удалось сохранить карточку.");
      }

      const saved: AthleteVersion = await response.json();

      setModalOpen(false);
      setPhoto(null);
      setPhotoPreview("");

      // Удаляем из истории поиска всех пользователей если редактировали
      if (editingId) {
        removeFromAllSearchHistories(editingId, "athlete");
      }

      const listResponse = await fetch(`${getBaseUrl()}/api/v1/athletes`, { headers: authHeaders() });
      if (listResponse.ok) {
        setAthletes(await listResponse.json());
      }

      if (editingId) {
        // При редактировании показываем уведомление в зависимости от статуса
        if (saved.status === "pending") {
          showToast("Изменения отправлены на модерацию");
        } else {
          showToast("Изменения сохранены");
        }
        await openAthlete(editingId);
      } else {
        setSearch("");
        if (saved.status === "approved") {
          await openAthlete(saved.athlete_id);
        } else {
          showToast("Карточка спортсмена отправлена на модерацию.");
        }
      }
    } catch (err) {
      console.error("Ошибка сохранения:", err);
      setError(
        err instanceof Error ? err.message : "Произошла ошибка сохранения."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteAthlete() {
    if (!selected) return;

    setError("");

    try {
      const headers = authHeaders();

      const response = await fetch(
        `${getBaseUrl()}/api/v1/athletes/${selected.id}`,
        { method: "DELETE", headers }
      );

      if (!response.ok) throw new Error();

      setSelected(null);
      setDeleteConfirm(false);

      const listResponse = await fetch(`${getBaseUrl()}/api/v1/athletes`);
      if (listResponse.ok) {
        setAthletes(await listResponse.json());
      }
    } catch {
      setError("Не удалось удалить спортсмена.");
    }
  }

  async function archiveAthlete(athleteId: number, reason: string) {
    setError("");

    try {
      const headers = authHeaders();

      const response = await fetch(
        `${getBaseUrl()}/api/v1/deletion-requests`,
        {
          method: "POST",
          headers: {
            ...headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            athlete_id: athleteId,
            reason: reason,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Не удалось создать заявку на архивирование");
      }

      const message = user?.role === "admin"
        ? "Спортсмен успешно архивирован"
        : "Заявка на архивирование отправлена администратору";
      showToast(message);
      setSelected(null);

      const listResponse = await fetch(`${getBaseUrl()}/api/v1/athletes`, { headers });
      if (listResponse.ok) {
        const athletesList = await listResponse.json();
        console.log("Загружено спортсменов:", athletesList.length, athletesList.map((a: any) => ({ id: a.id, name: `${a.last_name} ${a.first_name}`, is_archived: a.is_archived })));
        setAthletes(athletesList);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось архивировать спортсмена");
    }
  }


function openCompetitionCreate() {
  setEditingCompetitionId(null);
  setCompetitionForm({
    tournament_name: "",
    year: new Date().getFullYear(),
    placement: "",
    weight_category: "",
  });
  setCompetitionError("");
  setCompetitionFormOpen(true);
}

function openCompetitionEdit(item: Competition) {
  setEditingCompetitionId(item.id);
  setCompetitionForm({
    tournament_name: item.tournament_name,
    year: item.year,
    placement: item.placement || "",
    weight_category: item.weight_category || "",
  });
  setCompetitionError("");
  setCompetitionFormOpen(true);
}

async function saveCompetition(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();

  if (!selected) return;

  setCompetitionSaving(true);
  setCompetitionError("");

  try {
    const url = editingCompetitionId
      ? `${getBaseUrl()}/api/v1/competitions/${editingCompetitionId}`
      : `${getBaseUrl()}/api/v1/athletes/${selected.id}/competitions`;

    const headers = { ...authHeaders(), "Content-Type": "application/json" };

    const response = await fetch(url, {
      method: editingCompetitionId ? "PUT" : "POST",
      headers,
      body: JSON.stringify({
        tournament_name: competitionForm.tournament_name.trim(),
        year: competitionForm.year,
        placement: competitionForm.placement.trim() || null,
        weight_category: competitionForm.weight_category.trim() || null,
      }),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(result?.detail || "Не удалось сохранить соревнование.");
    }

    setCompetitionFormOpen(false);
    await openAthlete(selected.id);
  } catch (err) {
    setCompetitionError(
      err instanceof Error ? err.message : "Ошибка сохранения."
    );
  } finally {
    setCompetitionSaving(false);
  }
}

async function deleteCompetition(id: number) {
  if (!selected) return;

  setCompetitionError("");

  try {
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(
      `${getBaseUrl()}/api/v1/competitions/${id}`,
      { method: "DELETE", headers }
    );

    if (!response.ok) {
      throw new Error("Не удалось удалить запись.");
    }

    setCompetitionDeleteId(null);
    await openAthlete(selected.id);
  } catch (err) {
    setCompetitionError(
      err instanceof Error ? err.message : "Ошибка удаления."
    );
  }
}


  return (
    <main className="shell">
      {isAdmin ? (
        <TopBar
          title="Аккредитация спортсменов"
          subtitle="Taekwondo · World Taekwondo"
          showBackButton={false}
          pendingModeration={pendingModeration}
          pendingPasswordReset={pendingPasswordReset}
          pendingDeletionRequests={pendingDeletionRequests}
          unreadNotifications={unreadNotifications}
        />
      ) : isCoach ? (
        <TopBar
          title="Панель тренера"
          subtitle="Управление спортсменами"
          showBackButton={false}
          unreadNotifications={unreadNotifications}
        />
      ) : (
        <TopBar
          title="Аккредитация спортсменов"
          subtitle="Taekwondo · World Taekwondo"
          showBackButton={false}
          unreadNotifications={unreadNotifications}
        />
      )}

      {isCoach && (
        <section className="welcome">
          <h1>Единая база спортсменов</h1>
          <p>Панель тренера</p>
        </section>
      )}

      {error && <div className="global-error">{error}</div>}

      {selected ? (
        <section className="athletes-section">
          <button
            className="back-button"
            onClick={() => {
              setSelected(null);
              setDeleteConfirm(false);
              setError("");
            }}
          >
            ← Назад к списку
          </button>

          <div className="profile-card">
            {(isAdmin || isCoach) && (
              <div className="profile-actions">
                <button
                  className="edit-button"
                  onClick={() => openEditForm(selected)}
                >
                  Изменить карточку
                </button>
                <button
                  className="secondary-button"
                  onClick={() => setArchiveDialogOpen(true)}
                >
                  Архивировать
                </button>
                {isAdmin && (
                  <button
                    className="delete-button"
                    onClick={() => setDeleteConfirm(true)}
                  >
                    Удалить
                  </button>
                )}
              </div>
            )}

            {photoUrl(selected.photo_path) ? (
              <img
                className="profile-photo"
                src={photoUrl(selected.photo_path)}
                alt="Фотография спортсмена"
              />
            ) : (
              <div className="profile-avatar">
                {selected.first_name.charAt(0)}
              </div>
            )}

            <p className="eyebrow">КАРТОЧКА СПОРТСМЕНА</p>
            <h2>
              {selected.last_name} {selected.first_name}{" "}
              {selected.middle_name || ""}
            </h2>

            <div className="profile-details">
              <div>
                <small>Дата рождения</small>
                <strong>
                  {new Date(`${selected.birth_date}T00:00:00`).toLocaleDateString("ru-RU")}
                </strong>
              </div>
              <div>
                <small>Пол</small>
                <strong>
                  {selected.gender === "male" ? "Мужской" : "Женский"}
                </strong>
              </div>
              <div>
                <small>Пояс</small>
                <strong>{selected.belt}</strong>
              </div>
              <div>
                <small>Спортивный разряд</small>
                <strong>{selected.sport_rank || "Не указан"}</strong>
              </div>
              <div>
                <small>Тренер</small>
                <strong>{selected.coach_name || "Не указан"}</strong>
              </div>
            </div>

            {/* История версий карточки */}
            <div className="competition-section">
              <div className="competition-heading">
                <h3>История изменений карточки</h3>
                <button
                  className="secondary-button"
                  onClick={toggleVersions}
                >
                  {versionsOpen ? "Скрыть" : "Показать"}
                </button>
              </div>

              {versionsOpen && (
                <>
                  {versionsLoading && <p>Загружаем историю...</p>}

                  {!versionsLoading && versions.length === 0 && (
                    <p>История изменений пока пуста.</p>
                  )}

                  {!versionsLoading &&
                    versions.map((version) => (
                      <div className="competition-card" key={version.id}>
                        <div className="competition-card-content">
                          <strong>Версия {version.version_number}</strong>
                          <span>
                            {version.belt}
                            {version.sport_rank ? ` · ${version.sport_rank}` : ""}
                          </span>
                          <small>
                            {new Date(version.created_at).toLocaleString("ru-RU")}
                            {version.moderated_at &&
                              ` · рассмотрено ${new Date(version.moderated_at).toLocaleString("ru-RU")}`}
                          </small>
                          {version.moderation_comment && (
                            <p>Комментарий: {version.moderation_comment}</p>
                          )}
                        </div>

                        <span
                          style={{
                            color:
                              version.status === "approved"
                                ? "#4ADE80"
                                : version.status === "rejected"
                                  ? "#F87171"
                                  : "#F59E0B",
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {version.status === "approved"
                            ? "Утверждена"
                            : version.status === "rejected"
                              ? "Отклонена"
                              : "На модерации"}
                        </span>
                      </div>
                    ))}
                </>
              )}
            </div>


<div className="competition-section">
  <div className="competition-heading">
    <h3>История выступлений</h3>
    {(isAdmin || isCoach) && (
      <button
        className="add-button"
        onClick={openCompetitionCreate}
      >
        + Добавить
      </button>
    )}
  </div>

  {competitionError && (
    <p className="form-error">{competitionError}</p>
  )}

  {selected.competitions.length === 0 ? (
    <p>Пока нет записей о соревнованиях.</p>
  ) : (
    <Paginated
      items={selected.competitions}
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
        <article className="competition-card" key={item.id}>
          <div className="competition-card-content">
            <strong style={{ display: "block", marginBottom: "0.5rem" }}>{item.tournament_name}</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.5rem" }}>
              <span style={{ background: "#e8f1e9", border: "1px solid #b6d4b8", borderRadius: "4px", padding: "0.2rem 0.5rem", color: "#2d6a35", fontSize: "0.8rem" }}>
                📅 {item.year} год
              </span>
              {item.placement && (
                <span style={{ background: "#fef9c3", border: "1px solid #fde047", borderRadius: "4px", padding: "0.2rem 0.5rem", color: "#854d0e", fontSize: "0.8rem", fontWeight: 700 }}>
                  🏆 {item.placement} место
                </span>
              )}
              {item.weight_category && (
                <span style={{ background: "#e8f1e9", border: "1px solid #b6d4b8", borderRadius: "4px", padding: "0.2rem 0.5rem", color: "#2d6a35", fontSize: "0.8rem" }}>
                  ⚖️ {item.weight_category} кг
                </span>
              )}
            </div>
          </div>

          <div className="competition-actions">
            {(isAdmin || isCoach) && (
              <>
                <button
                  className="edit-button"
                  onClick={() => openCompetitionEdit(item)}
                >
                  Изменить
                </button>
                <button
                  className="delete-button"
                  onClick={() => setCompetitionDeleteId(item.id)}
                >
                  Удалить
                </button>
              </>
            )}
          </div>

          {competitionDeleteId === item.id && (
            <div className="competition-delete-confirm">
              <span>Удалить эту запись?</span>
              <button
                className="secondary-button"
                onClick={() => setCompetitionDeleteId(null)}
              >
                Отмена
              </button>
              <button
                className="delete-button"
                onClick={() => deleteCompetition(item.id)}
              >
                Подтвердить
              </button>
            </div>
          )}
        </article>
      )}
    />
  )}
</div>

          </div>
        </section>
      ) : isAdmin ? (
        // Дашборд администратора
        <section className="athletes-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">ПАНЕЛЬ УПРАВЛЕНИЯ</p>
              <h2>Административные функции</h2>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridAutoRows: '1fr', gap: '1rem' }}>
            {/* Модерация */}
            <Link
              to="/moderation"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#0369A1';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📋</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Модерация</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Карточки на проверке
              </p>
              {pendingModeration > 0 && (
                <span style={{
                  marginTop: '0.75rem',
                  padding: '0.25rem 0.75rem',
                  background: '#0369A1',
                  color: '#F8FAFC',
                  borderRadius: '12px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  alignSelf: 'flex-start',
                }}>
                  {pendingModeration} заявок
                </span>
              )}
            </Link>

            {/* Восстановление паролей */}
            <Link
              to="/password-reset"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#7c3aed';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔑</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Восстановление</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Заявки на сброс пароля
              </p>
              {pendingPasswordReset > 0 && (
                <span style={{
                  marginTop: '0.75rem',
                  padding: '0.25rem 0.75rem',
                  background: '#7c3aed',
                  color: '#F8FAFC',
                  borderRadius: '12px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  alignSelf: 'flex-start',
                }}>
                  {pendingPasswordReset} заявок
                </span>
              )}
            </Link>

            {/* Архив */}
            <Link
              to="/deletion-requests"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#DC2626';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📦</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Архив</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Архивированные спортсмены
              </p>
              {pendingDeletionRequests > 0 && (
                <span style={{
                  marginTop: '0.75rem',
                  padding: '0.25rem 0.75rem',
                  background: '#DC2626',
                  color: '#F8FAFC',
                  borderRadius: '12px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  alignSelf: 'flex-start',
                }}>
                  {pendingDeletionRequests} заявок
                </span>
              )}
            </Link>

            {/* Клубы */}
            <Link
              to="/clubs"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#38BDF8';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🥋</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Клубы</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Управление клубами
              </p>
              {pendingCoachRequests > 0 && (
                <span style={{
                  marginTop: '0.75rem',
                  padding: '0.25rem 0.75rem',
                  background: '#38BDF8',
                  color: '#0F172A',
                  borderRadius: '12px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  alignSelf: 'flex-start',
                }}>
                  {pendingCoachRequests} заявок
                </span>
              )}
            </Link>

            {/* Учётные записи */}
            <Link
              to="/accounts"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#38BDF8';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>👥</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Учётные записи</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Пользователи системы
              </p>
            </Link>

            {/* Аккредитации */}
            <Link
              to="/accreditation"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#4ADE80';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🎖️</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Аккредитации</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Выдача аккредитаций
              </p>
            </Link>

            {/* Создать аккаунт */}
            <div
              onClick={openCreateForm}
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#4ADE80';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>➕</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Создать аккаунт</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Новый пользователь
              </p>
            </div>

            {/* Экспорт в Excel */}
            <a
              href={`${getBaseUrl()}/api/v1/export/athletes.xlsx`}
              download
              onClick={(e) => {
                e.preventDefault();
                const token = localStorage.getItem("token");
                if (!token) return;
                fetch(`${getBaseUrl()}/api/v1/export/athletes.xlsx`, {
                  headers: { Authorization: `Bearer ${token}` },
                })
                  .then((r) => r.blob())
                  .then((blob) => {
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `accreditation_${new Date().toISOString().slice(0, 10)}.xlsx`;
                    a.click();
                    window.URL.revokeObjectURL(url);
                  });
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#0369A1';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📊</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Экспорт в Excel</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Выгрузить данные
              </p>
            </a>

            {/* Настройки */}
            <Link
              to="/settings"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#94A3B8';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚙️</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Настройки</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Профиль и выход
              </p>
            </Link>
          </div>
        </section>
      ) : isCoach ? (
        <section className="athletes-section">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridAutoRows: '1fr', gap: '1rem' }}>
            {/* Мои спортсмены */}
            <Link
              to="/my-athletes"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s, background 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#0369A1';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>👥</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Мои спортсмены</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Список вашей команды
              </p>
              {athletes.length > 0 && (
                <span style={{
                  marginTop: '0.75rem',
                  padding: '0.25rem 0.75rem',
                  background: '#0369A1',
                  color: '#F8FAFC',
                  borderRadius: '12px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  alignSelf: 'flex-start',
                }}>
                  {athletes.length} спортсменов
                </span>
              )}
            </Link>

            {/* Добавить спортсмена */}
            <div
              onClick={() => {
                setCoachTab("create");
                openCreateForm();
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                padding: '1.5rem',
                background: coachTab === "create" ? '#10B981' : '#1E293B',
                borderRadius: '8px',
                border: '1px solid ' + (coachTab === "create" ? '#10B981' : '#334155'),
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s, background 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                if (coachTab !== "create") {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.borderColor = '#10B981';
                }
              }}
              onMouseLeave={(e) => {
                if (coachTab !== "create") {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.borderColor = '#334155';
                }
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>➕</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Добавить спортсмена</strong>
              <p style={{ fontSize: '0.875rem', color: coachTab === "create" ? '#DCFCE7' : '#94A3B8', margin: 0 }}>
                Новая карточка
              </p>
            </div>

            {/* Выгрузить в Excel */}
            <a
              href={`${getBaseUrl()}/api/v1/export/athletes.xlsx`}
              onClick={(e) => {
                e.preventDefault();
                const token = localStorage.getItem("token");
                if (!token) return;
                fetch(`${getBaseUrl()}/api/v1/export/athletes.xlsx`, {
                  headers: { Authorization: `Bearer ${token}` },
                })
                  .then((r) => r.blob())
                  .then((blob) => {
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `accreditation_${new Date().toISOString().slice(0, 10)}.xlsx`;
                    a.click();
                    window.URL.revokeObjectURL(url);
                  });
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#38BDF8';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📊</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Выгрузить в Excel</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Экспорт данных
              </p>
            </a>

            {/* Мои заявки */}
            <Link
              to="/my-requests"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#F59E0B';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📋</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Мои заявки</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Заявки на присоединение
              </p>
              {pendingMyRequests > 0 && isCoach && (
                <span style={{
                  marginTop: '0.75rem',
                  padding: '0.25rem 0.75rem',
                  background: '#F59E0B',
                  color: '#1E293B',
                  borderRadius: '12px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  alignSelf: 'flex-start',
                }}>
                  {pendingMyRequests} активных
                </span>
              )}
            </Link>

            {/* Архив */}
            <Link
              to="/deletion-requests"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#DC2626';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📦</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Архив</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Запросы на архивирование
              </p>
            </Link>

            {/* Учётные записи */}
            <Link
              to="/accounts"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#38BDF8';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔐</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Учётные записи</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Логины и пароли
              </p>
            </Link>

            {/* Клубы */}
            <Link
              to="/clubs"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#4ADE80';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🥋</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Клубы</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Управление клубами
              </p>
            </Link>

            {/* Настройки */}
            <Link
              to="/settings"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#7c3aed';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚙️</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Настройки</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Профиль и выход
              </p>
            </Link>

            {/* Мой профиль */}
            <Link
              to="/my-profile"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '1.5rem',
                background: '#1E293B',
                borderRadius: '8px',
                border: '1px solid #334155',
                textDecoration: 'none',
                color: '#F8FAFC',
                transition: 'transform 0.2s, border-color 0.2s',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#38BDF8';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#334155';
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>👤</div>
              <strong style={{ fontSize: '1.125rem', marginBottom: '0.25rem' }}>Мой профиль</strong>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0 }}>
                Личная информация
              </p>
            </Link>
          </div>

          {/* Содержимое вкладок */}
          {coachTab === "athletes" && (
            <section style={{ marginTop: '2rem' }} className="athletes-section">
              <div className="search-box">
                <span>⌕</span>
                <input
                  type="search"
                  placeholder="Поиск по фамилии или имени..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              {loading && <p>Загружаем список спортсменов...</p>}

              {!loading && athletes.length === 0 && (
                <div className="empty-state">
                  <strong>Спортсмены не найдены</strong>
                  <p>
                    {search
                      ? "Попробуйте изменить поисковый запрос."
                      : "Добавьте первую карточку спортсмена."}
                  </p>
                </div>
              )}

              <div className="athlete-list">
                {athletes.map((athlete) => (
                  <article
                    className="athlete-card"
                    key={athlete.id}
                    onClick={() => openAthlete(athlete.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openAthlete(athlete.id);
                      }
                    }}
                  >
                    {athlete.photo_path && photoUrl(athlete.photo_path) ? (
                      <img
                        className="athlete-photo"
                        src={photoUrl(athlete.photo_path)}
                        alt=""
                      />
                    ) : (
                      <div className="athlete-avatar">
                        {(athlete.first_name || "?").charAt(0)}
                      </div>
                    )}

                    <div className="athlete-info">
                      <h3>
                        {athlete.last_name} {athlete.first_name}{" "}
                        {athlete.middle_name || ""}
                      </h3>
                      <p>{athlete.belt}</p>
                      <small>{athlete.sport_rank || "Без разряда"}</small>
                    </div>
                    <span className="arrow">›</span>
                  </article>
                ))}
              </div>
            </section>
          )}
        </section>
      ) : (
        <section className="athletes-section">
          <div className="empty-state">
            <strong>Недостаточно прав</strong>
            <p>Эта страница недоступна для вашей роли.</p>
          </div>
        </section>
      )}

      {modalOpen && (
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setModalOpen(false);
            }
          }}
        >
          <section className="athlete-modal">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">
                  {editingId ? "ИЗМЕНЕНИЕ ДАННЫХ" : "НОВАЯ КАРТОЧКА"}
                </p>
                <h2>
                  {editingId ? "Редактировать спортсмена" : "Добавить спортсмена"}
                </h2>
              </div>
              <button
                className="close-button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                aria-label="Закрыть"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveAthlete}>
              {/* Загрузка фото — для спортсменов обязательно, для тренеров/админов опционально */}
              {!editingId && (
                <label className="photo-upload">
                  {photoPreview ? (
                    <img src={photoPreview} alt="Предпросмотр фотографии" />
                  ) : (
                    <span className="photo-placeholder">＋</span>
                  )}
                  <span>
                    <strong>Фотография {form.role === "athlete" ? "спортсмена" : form.role === "coach" ? "тренера" : "администратора"}</strong>
                    <small>JPG, PNG или WEBP · до 5 МБ</small>
                    <small>{form.role === "athlete" ? "Обязательное поле" : "Необязательное поле"}</small>
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;

                      if (file.size > 15 * 1024 * 1024) {
                        setError("Исходная фотография не должна превышать 15 МБ.");
                        event.target.value = "";
                        return;
                      }

                      setError("");
                      setCropImage(URL.createObjectURL(file));
                      event.target.value = "";
                    }}
                  />
                </label>
              )}

              {/* При редактировании показываем фото только для спортсменов */}
              {editingId && (
                <label className="photo-upload">
                  {photoPreview ? (
                    <img src={photoPreview} alt="Предпросмотр фотографии" />
                  ) : (
                    <span className="photo-placeholder">＋</span>
                  )}
                  <span>
                    <strong>Фотография спортсмена</strong>
                    <small>JPG, PNG или WEBP · до 5 МБ</small>
                    <small>Можно оставить прежнюю</small>
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;

                      if (file.size > 15 * 1024 * 1024) {
                        setError("Исходная фотография не должна превышать 15 МБ.");
                        event.target.value = "";
                        return;
                      }

                      setError("");
                      setCropImage(URL.createObjectURL(file));
                      event.target.value = "";
                    }}
                  />
                </label>
              )}

              <div className="form-grid">
                {/* Роль */}
                {!editingId && isAdmin && (
                  <label className="full-width">
                    Роль *
                    <select
                      value={form.role}
                      onChange={(event) => updateField("role", event.target.value)}
                    >
                      <option value="athlete">Спортсмен</option>
                      <option value="coach">Тренер</option>
                      <option value="admin">Администратор</option>
                    </select>
                  </label>
                )}

                {/* Фамилия | Имя */}
                <label>
                  Фамилия *
                  <input
                    required
                    value={form.last_name}
                    onChange={(event) => updateField("last_name", event.target.value)}
                    maxLength={100}
                  />
                </label>

                <label>
                  Имя *
                  <input
                    required
                    value={form.first_name}
                    onChange={(event) => updateField("first_name", event.target.value)}
                    maxLength={100}
                  />
                </label>

                {/* Отчество | Дата рождения */}
                <label>
                  Отчество
                  <input
                    value={form.middle_name}
                    onChange={(event) => updateField("middle_name", event.target.value)}
                    maxLength={100}
                  />
                </label>

                {(editingId || form.role === "athlete" || (!editingId && isAdmin && (form.role === "coach" || form.role === "admin"))) && (
                  <label>
                    Дата рождения {form.role === "athlete" || editingId ? "*" : ""}
                    <input
                      type="date"
                      required={form.role === "athlete" || !!editingId}
                      value={form.birth_date}
                      onChange={(event) => updateField("birth_date", event.target.value)}
                    />
                  </label>
                )}

                {/* Пол | Пояс */}
                {(editingId || form.role === "athlete" || (!editingId && isAdmin && (form.role === "coach" || form.role === "admin"))) && (
                  <>
                    <label>
                      Пол {form.role === "athlete" || editingId ? "*" : ""}
                      <select
                        required={form.role === "athlete" || !!editingId}
                        value={form.gender}
                        onChange={(event) => updateField("gender", event.target.value)}
                      >
                        <option value="male">Мужской</option>
                        <option value="female">Женский</option>
                      </select>
                    </label>

                    <label>
                      Пояс {form.role === "athlete" || editingId ? "*" : ""}
                      <select
                        required={form.role === "athlete" || !!editingId}
                        value={form.belt}
                        onChange={(event) => updateField("belt", event.target.value)}
                      >
                        {belts.map((belt) => (
                          <option key={belt} value={belt}>{belt}</option>
                        ))}
                      </select>
                    </label>

                    {/* Спортивный разряд | Клуб */}
                    <label>
                      Спортивный разряд
                      <input
                        placeholder="Например: I юношеский"
                        value={form.sport_rank}
                        onChange={(event) => updateField("sport_rank", event.target.value)}
                        maxLength={100}
                      />
                    </label>

                    {!editingId && isAdmin && (form.role === "coach" || form.role === "admin") && (
                      <label>
                        Клуб {form.role === "coach" ? "*" : ""}
                        <select
                          required={form.role === "coach"}
                          value={form.coach_id}
                          onChange={(event) => updateField("coach_id", event.target.value)}
                        >
                          <option value="">Выберите клуб</option>
                          {clubs.map((club) => (
                            <option key={club.id} value={club.id}>
                              {club.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    {isAdmin && (form.role === "athlete" || editingId) && (
                      <label>
                        Тренер {!editingId && "*"}
                        <select
                          required={!editingId}
                          value={form.coach_id}
                          onChange={(event) => updateField("coach_id", event.target.value)}
                        >
                          <option value="">Выберите тренера</option>
                          {coaches.map((coach) => (
                            <option key={coach.id} value={coach.id}>
                              {coach.last_name} {coach.first_name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    {/* Описание - только для тренеров/админов */}
                    {!editingId && isAdmin && (form.role === "coach" || form.role === "admin") && (
                      <label className="full-width">
                        Описание
                        <input
                          placeholder="Описание тренера, его достижения и опыт"
                          value={form.description}
                          onChange={(event) => updateField("description", event.target.value)}
                          maxLength={500}
                        />
                      </label>
                    )}
                  </>
                )}

                {/* Логин и пароль только при создании */}
                {!editingId && (
                  <>
                    <label className="full-width">
                      Логин для входа *
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                          required
                          value={form.username}
                          onChange={(event) => updateField("username", event.target.value)}
                          maxLength={50}
                          placeholder="Логин для входа"
                        />
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => {
                            if (form.last_name && form.first_name) {
                              updateField("username", generateUsername(form.last_name, form.first_name));
                            } else {
                              setError("Сначала заполните Фамилию и Имя");
                            }
                          }}
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          Авто
                        </button>
                      </div>
                    </label>

                    <label className="full-width">
                      Пароль *
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                          required
                          value={form.password}
                          onChange={(event) => updateField("password", event.target.value)}
                          maxLength={50}
                          placeholder="Пароль для входа"
                        />
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => updateField("password", generatePassword())}
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          Авто
                        </button>
                      </div>
                      <small style={{ color: '#94A3B8', fontSize: '0.75rem' }}>
                        Сохраните логин и пароль — они понадобятся для входа
                      </small>
                    </label>
                  </>
                )}
              </div>

              {error && <p className="form-error">{error}</p>}

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="add-button"
                  disabled={saving}
                >
                  {saving ? "Отправляем..." : editingId && isAdmin ? "Сохранить" : isAdmin ? "Создать" : "Отправить на модерацию"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}


{competitionFormOpen && (
  <div className="modal-overlay">
    <section className="athlete-modal competition-modal">
      <div className="modal-heading">
        <div>
          <p className="eyebrow">ИСТОРИЯ ВЫСТУПЛЕНИЙ</p>
          <h2>
            {editingCompetitionId
              ? "Изменить соревнование"
              : "Добавить соревнование"}
          </h2>
        </div>

        <button
          className="close-button"
          onClick={() => setCompetitionFormOpen(false)}
          disabled={competitionSaving}
        >
          ×
        </button>
      </div>

      <form onSubmit={saveCompetition}>
        <div className="form-grid">
          <label className="full-width">
            Название турнира *
            <input
              required
              maxLength={200}
              value={competitionForm.tournament_name}
              onChange={(event) =>
                setCompetitionForm((previous) => ({
                  ...previous,
                  tournament_name: event.target.value,
                }))
              }
              placeholder="Например: Первенство города"
            />
          </label>

          <label>
            Год *
            <input
              type="number"
              required
              min="1900"
              max="2100"
              value={competitionForm.year}
              onChange={(event) =>
                setCompetitionForm((previous) => ({
                  ...previous,
                  year: Number(event.target.value),
                }))
              }
            />
          </label>

          <label>
            Результат
            <input
              maxLength={100}
              value={competitionForm.placement}
              onChange={(event) =>
                setCompetitionForm((previous) => ({
                  ...previous,
                  placement: event.target.value,
                }))
              }
              placeholder="Например: 1 место"
            />
          </label>

          <label className="full-width">
            Весовая категория
            <input
              maxLength={50}
              value={competitionForm.weight_category}
              onChange={(event) =>
                setCompetitionForm((previous) => ({
                  ...previous,
                  weight_category: event.target.value,
                }))
              }
              placeholder="Например: до 45 кг"
            />
          </label>
        </div>

        {competitionError && (
          <p className="form-error">{competitionError}</p>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => setCompetitionFormOpen(false)}
            disabled={competitionSaving}
          >
            Отмена
          </button>

          <button
            type="submit"
            className="add-button"
            disabled={competitionSaving}
          >
            {competitionSaving ? "Сохраняем..." : "Сохранить"}
          </button>
        </div>
      </form>
    </section>
  </div>
)}


      {cropImage && (
  <CropPhoto
    image={cropImage}
    onCancel={() => {
      URL.revokeObjectURL(cropImage);
      setCropImage("");
    }}
    onConfirm={(file) => {
      setPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
      URL.revokeObjectURL(cropImage);
      setCropImage("");
    }}
  />
)}

    <PromptDialog
      isOpen={archiveDialogOpen}
      title="Подать заявку на архивирование"
      message="Введите причину:"
      placeholder="Например: Завершение спортивной карьеры"
      defaultValue="Завершение спортивной карьеры"
      onConfirm={(reason) => {
        if (selected) {
          archiveAthlete(selected.id, reason);
        }
        setArchiveDialogOpen(false);
      }}
      onCancel={() => setArchiveDialogOpen(false)}
      confirmText="Подать заявку"
      cancelText="Отмена"
    />

    <ConfirmDialog
      isOpen={deleteConfirm}
      title="Удалить карточку спортсмена?"
      message="Это действие нельзя отменить. Данные будут безвозвратно удалены."
      onConfirm={deleteAthlete}
      onCancel={() => setDeleteConfirm(false)}
      confirmText="Да, удалить"
      cancelText="Отмена"
      isDangerous={true}
    />

    </main>
  );
}

export default Dashboard;

