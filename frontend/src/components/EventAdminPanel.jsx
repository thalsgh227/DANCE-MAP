
import { useState, useEffect } from "react";
import { loadKakaoSDK } from "../utils/kakao";

const API_URL =
  import.meta.env.VITE_API_BASE_URL || "/api";

function EventAdminPanel({
  mode = "create",
  initialEvent = null,
  adminToken,
  onSuccess,
  onCancel,
}) {
  const isEditMode = mode === "edit";

  const [event, setEvent] = useState({
    category: initialEvent?.category || "BATTLE",
    genre: initialEvent?.genre || "",
    title: initialEvent?.title || "",
    address: initialEvent?.address || "",
    latitude: initialEvent?.latitude ?? "",
    longitude: initialEvent?.longitude ?? "",
    event_date: initialEvent?.event_date || "",
    start_time: initialEvent?.start_time?.slice(0, 5) || "",
    end_time: initialEvent?.end_time?.slice(0, 5) || "",
    description: initialEvent?.description || "",
    registration_url: initialEvent?.registration_url || "",
  });

  const [genres, setGenres] = useState([]);
const [newGenreName, setNewGenreName] = useState("");
const [addingGenre, setAddingGenre] = useState(false);
const [loadingGenres, setLoadingGenres] = useState(true);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

 useEffect(() => {
  const fetchGenres = async () => {
    try {
      const response = await fetch(`${API_URL}/genres`);

      if (!response.ok) {
        throw new Error("장르 목록을 불러오지 못했습니다.");
      }

      const data = await response.json();
      setGenres(data);
    } catch (error) {
      console.error("장르 조회 오류:", error);
      setMessage(error.message);
      setMessageType("error");
    } finally {
      setLoadingGenres(false);
    }
  };

  fetchGenres();
}, []);

  const updateEvent = (field, value) => {
    setEvent((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleAddGenre = async () => {
  const name = newGenreName.trim();

  if (!name) {
    setMessage("추가할 장르 이름을 입력해 주세요.");
    setMessageType("error");
    return;
  }

  try {
    setAddingGenre(true);
    setMessage("");

    const response = await fetch(`${API_URL}/genres`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ name }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "장르 추가에 실패했습니다."
      );
    }

    setGenres((prev) => [...prev, data.genre]);

    // 새로 추가한 장르를 현재 이벤트에 자동 선택
    updateEvent("genre", data.genre.name);

    setNewGenreName("");
    setMessage("새로운 장르가 추가되었습니다.");
    setMessageType("success");
  } catch (error) {
    setMessage(error.message);
    setMessageType("error");
  } finally {
    setAddingGenre(false);
  }
};

  // 주소로 위도와 경도 검색
  const handleAddressSearch = async () => {
    const address = event.address.trim();

    if (!address) {
      setMessage("주소를 먼저 입력해 주세요.");
      setMessageType("error");
      return;
    }

    try {
      setSearchingAddress(true);
      setMessage("");

      const kakao = await loadKakaoSDK();
      const geocoder = new kakao.maps.services.Geocoder();

      geocoder.addressSearch(address, (result, status) => {
        setSearchingAddress(false);

        if (
          status === kakao.maps.services.Status.OK &&
          result.length > 0
        ) {
          const location = result[0];

          setEvent((prev) => ({
            ...prev,
            latitude: location.y,
            longitude: location.x,
          }));

          setMessage("주소 검색 성공! 좌표가 입력되었습니다.");
          setMessageType("success");
        } else {
          setMessage("검색 결과가 없습니다. 주소를 확인해 주세요.");
          setMessageType("error");
        }
      });
    } catch (error) {
      console.error("카카오 주소 검색 오류:", error);

      setSearchingAddress(false);
      setMessage(error.message || "주소 검색에 실패했습니다.");
      setMessageType("error");
    }
  };

  // 이벤트 등록 또는 수정
  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setMessageType("");

    if (
      event.latitude === "" ||
      event.longitude === ""
    ) {
      setMessage("주소 검색을 통해 좌표를 먼저 입력해 주세요.");
      setMessageType("error");
      return;
    }

    const payload = {
      category: event.category,
      genre: event.genre.trim(),
      title: event.title.trim(),
      address: event.address.trim(),
      latitude: Number(event.latitude),
      longitude: Number(event.longitude),
      event_date: event.event_date,
      start_time: event.start_time || null,
      end_time: event.end_time || null,
      description: event.description.trim() || null,
      registration_url: event.registration_url.trim() || null,
    };

    try {
      setSubmitting(true);

      const url = isEditMode
        ? `${API_URL}/events/${initialEvent.id}`
        : `${API_URL}/events`;

      const response = await fetch(url, {
        method: isEditMode ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : JSON.stringify(data.detail || data)
        );
      }

      onSuccess?.();
    } catch (error) {
      console.error("이벤트 저장 오류:", error);

      setMessage(
        error.message ||
          `이벤트 ${isEditMode ? "수정" : "등록"}에 실패했습니다.`
      );
      setMessageType("error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-heading">
        <div>
          <h2>
            {isEditMode ? "이벤트 정보 수정" : "이벤트 등록"}
          </h2>
          <p>
            배틀 또는 공연 및 기타 정보를 입력하세요.
          </p>
        </div>

        <button
          type="button"
          className="admin-back-button"
          onClick={onCancel}
        >
          돌아가기
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <section className="admin-section">
          <h3>기본 정보</h3>

          <div className="admin-field">
            <label>이벤트 유형 *</label>
            <select
              required
              value={event.category}
              onChange={(e) =>
                updateEvent("category", e.target.value)
              }
            >
              <option value="BATTLE">BATTLE</option>
              <option value="PERFORMANCE">PERFORMANCE</option>
              <option value="ETC">ETC.</option>
            </select>
          </div>

          <div className="admin-field">
            <label>이벤트명 *</label>
            <input
              type="text"
              required
              maxLength={150}
              placeholder="예: STREET DANCE BATTLE"
              value={event.title}
              onChange={(e) =>
                updateEvent("title", e.target.value)
              }
            />
          </div>

          <div className="admin-field">
  <label>장르 *</label>

  <select
    required
    value={event.genre}
    onChange={(e) =>
      updateEvent("genre", e.target.value)
    }
  >
    <option value="">장르 선택</option>

    {genres.map((genre) => (
      <option key={genre.id} value={genre.name}>
        {genre.name.charAt(0).toUpperCase() +
          genre.name.slice(1)}
      </option>
    ))}

    {event.genre &&
      !genres.some(
        (genre) => genre.name === event.genre
      ) && (
        <option value={event.genre}>
          {event.genre}
        </option>
      )}
  </select>

  <div className="add-genre-area">
    <input
      type="text"
      placeholder="새로운 장르 입력"
      value={newGenreName}
      onChange={(e) => setNewGenreName(e.target.value)}
      maxLength={50}
    />

    <button
      type="button"
      className="add-class-button"
      onClick={handleAddGenre}
      disabled={addingGenre || loadingGenres}
    >
      {addingGenre ? "추가 중..." : "+ 장르 추가"}
    </button>
  </div>
</div>
        </section>

        <section className="admin-section">
          <h3>장소 정보</h3>

          <div className="admin-field">
            <label>주소 *</label>

            <div className="address-search-row">
              <input
                type="text"
                required
                placeholder="도로명 또는 지번 주소"
                value={event.address}
                onChange={(e) => {
                  updateEvent("address", e.target.value);
                  updateEvent("latitude", "");
                  updateEvent("longitude", "");
                  setMessage("");
                }}
              />

              <button
                type="button"
                className="address-search-button"
                onClick={handleAddressSearch}
                disabled={searchingAddress}
              >
                {searchingAddress ? "검색 중..." : "주소 검색"}
              </button>
            </div>
          </div>

          <div className="admin-coordinate-grid">
            <div className="admin-field">
              <label>위도</label>
              <input
                type="number"
                readOnly
                value={event.latitude}
                placeholder="주소 검색으로 자동 입력"
              />
            </div>

            <div className="admin-field">
              <label>경도</label>
              <input
                type="number"
                readOnly
                value={event.longitude}
                placeholder="주소 검색으로 자동 입력"
              />
            </div>
          </div>
        </section>

        <section className="admin-section">
          <h3>일정 정보</h3>

          <div className="admin-field">
            <label>이벤트 날짜 *</label>
            <input
              type="date"
              required
              value={event.event_date}
              onChange={(e) =>
                updateEvent("event_date", e.target.value)
              }
            />
          </div>

          <div className="admin-coordinate-grid">
            <div className="admin-field">
              <label>시작 시간</label>
              <input
                type="time"
                value={event.start_time}
                onChange={(e) =>
                  updateEvent("start_time", e.target.value)
                }
              />
            </div>

            <div className="admin-field">
              <label>종료 시간</label>
              <input
                type="time"
                value={event.end_time}
                onChange={(e) =>
                  updateEvent("end_time", e.target.value)
                }
              />
            </div>
          </div>
        </section>

        <section className="admin-section">
          <h3>상세 설명</h3>

          <div className="admin-field">
            <label>참가 신청 링크</label>
                <input
                    type="url"
                    placeholder="https://example.com"
                    value={event.registration_url}
                    onChange={(e) =>
                    updateEvent("registration_url", e.target.value)
                    }
                />
                <small>참가 신청 페이지 주소를 입력하세요. 입력하지 않아도 됩니다.</small>
            <label>설명</label>
            <textarea
              rows={5}
              placeholder="이벤트에 대한 설명을 입력하세요."
              value={event.description}
              onChange={(e) =>
                updateEvent("description", e.target.value)
              }
            />
          </div>
        </section>

        {message && (
          <div className={`admin-${messageType}`}>
            {message}
          </div>
        )}

        <button
          type="submit"
          className="admin-submit-button"
          disabled={submitting || searchingAddress}
        >
          {submitting
            ? "저장 중..."
            : isEditMode
              ? "수정 내용 저장"
              : "이벤트 등록하기"}
        </button>
      </form>
    </div>
  );
}

export default EventAdminPanel;
