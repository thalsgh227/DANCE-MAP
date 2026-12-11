
import { useState, useEffect } from "react";
import { loadKakaoSDK } from "../utils/kakao";

const API_URL =
  import.meta.env.VITE_API_BASE_URL || "/api";

function ShortTermClassAdminPanel({
  mode = "create",
  initialClass = null,
  adminToken,
  onSuccess,
  onCancel,
}) {
  const isEditMode = mode === "edit";

  const [item, setItem] = useState({
  title: initialClass?.title || "",
  genres: Array.isArray(initialClass?.genres)
    ? initialClass.genres
    : initialClass?.genre
      ? [initialClass.genre]
      : [],
  address: initialClass?.address || "",
  latitude: initialClass?.latitude ?? "",
  longitude: initialClass?.longitude ?? "",
  start_date: initialClass?.start_date || "",
  end_date: initialClass?.end_date || "",
  start_time: initialClass?.start_time?.slice(0, 5) || "",
  end_time: initialClass?.end_time?.slice(0, 5) || "",
  registration_url: initialClass?.registration_url || "",
  description: initialClass?.description || "",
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
        setGenres(await response.json());
      } catch (error) {
        setMessage(error.message);
        setMessageType("error");
      } finally {
        setLoadingGenres(false);
      }
    };

    fetchGenres();
  }, []);

  const updateItem = (field, value) => {
    setItem((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const toggleGenre = (genreName) => {
  setItem((prev) => ({
    ...prev,
    genres: prev.genres.includes(genreName)
      ? prev.genres.filter((genre) => genre !== genreName)
      : [...prev.genres, genreName],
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
        throw new Error(data.detail || "장르 추가에 실패했습니다.");
      }

      setGenres((prev) =>
        prev.some((genre) => genre.name === data.genre.name)
            ? prev
            : [...prev, data.genre]
        );

      setItem((prev) => ({
      ...prev,
      genres: prev.genres.includes(data.genre.name)
         ? prev.genres
         : [...prev.genres, data.genre.name],
      }));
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

  const handleAddressSearch = async () => {
    const address = item.address.trim();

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
          setItem((prev) => ({
            ...prev,
            latitude: result[0].y,
            longitude: result[0].x,
          }));
          setMessage("주소 검색 성공! 좌표가 입력되었습니다.");
          setMessageType("success");
        } else {
          setMessage("검색 결과가 없습니다. 주소를 확인해 주세요.");
          setMessageType("error");
        }
      });
    } catch (error) {
      setSearchingAddress(false);
      setMessage(error.message || "주소 검색에 실패했습니다.");
      setMessageType("error");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setMessageType("");

    if (item.end_date < item.start_date) {
      setMessage("종료일은 시작일보다 빠를 수 없습니다.");
      setMessageType("error");
      return;
    }

    if (item.genres.length === 0) {
    setMessage("장르를 하나 이상 선택해 주세요.");
    setMessageType("error");
    return;
    }

    if (
      (item.latitude === "") !==
      (item.longitude === "")
    ) {
      setMessage("위도와 경도를 함께 입력해 주세요.");
      setMessageType("error");
      return;
    }

    const payload = {
      title: item.title.trim(),
      genres: item.genres,
      address: item.address.trim() || null,
      latitude:
        item.latitude === "" ? null : Number(item.latitude),
      longitude:
        item.longitude === "" ? null : Number(item.longitude),
      start_date: item.start_date,
      end_date: item.end_date,
      start_time: item.start_time || null,
      end_time: item.end_time || null,
      registration_url: item.registration_url.trim() || null,
      description: item.description.trim() || null,
    };

    try {
      setSubmitting(true);

      const url = isEditMode
        ? `${API_URL}/short-term-classes/${initialClass.id}`
        : `${API_URL}/short-term-classes`;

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
      setMessage(
        error.message ||
          `단기 클래스 ${isEditMode ? "수정" : "등록"}에 실패했습니다.`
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
            {isEditMode ? "단기 클래스 정보 수정" : "단기 클래스 등록"}
          </h2>
          <p>단기 클래스 정보를 입력하세요.</p>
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
            <label>클래스명 *</label>
            <input
              required
              maxLength={150}
              value={item.title}
              placeholder="예: WEEKEND HIPHOP CLASS"
              onChange={(e) => updateItem("title", e.target.value)}
            />
          </div>          
            <div className="admin-field">
            <label>장르 * (복수 선택 가능)</label>

            <div className="genre-checkbox-list">
            {loadingGenres ? (
                <p>장르 목록을 불러오는 중...</p>
            ) : (
                <>
                {genres.map((genre) => (
                    <label key={genre.id} className="genre-checkbox-item">
                    <input
                        type="checkbox"
                        checked={item.genres.includes(genre.name)}
                        onChange={() => toggleGenre(genre.name)}
                    />
                    <span>{genre.name}</span>
                    </label>
                ))}

                {item.genres
                    .filter((name) => !genres.some((g) => g.name === name))
                    .map((name) => (
                    <label key={name} className="genre-checkbox-item">
                        <input
                        type="checkbox"
                        checked
                        onChange={() => toggleGenre(name)}
                        />
                        <span>{name}</span>
                    </label>
                    ))}
                </>
            )}
            </div>

            {item.genres.length > 0 && (
                <small>
                선택된 장르: {item.genres.join(", ")}
                </small>
            )}

            <div className="add-genre-area">
                <input
                value={newGenreName}
                maxLength={50}
                placeholder="새로운 장르 입력"
                onChange={(e) => setNewGenreName(e.target.value)}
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
          <p>장소가 정해지지 않았다면 비워둘 수 있습니다.</p>

          <div className="admin-field">
            <label>주소</label>
            <div className="address-search-row">
              <input
                value={item.address}
                placeholder="도로명 또는 지번 주소"
                onChange={(e) => {
                  setItem((prev) => ({
                    ...prev,
                    address: e.target.value,
                    latitude: "",
                    longitude: "",
                  }));
                  setMessage("");
                }}
              />
              <button
                type="button"
                className="address-search-button"
                onClick={handleAddressSearch}
                disabled={searchingAddress || !item.address.trim()}
              >
                {searchingAddress ? "검색 중..." : "주소 검색"}
              </button>
            </div>
          </div>

          <div className="admin-coordinate-grid">
            <div className="admin-field">
              <label>위도</label>
              <input readOnly value={item.latitude} placeholder="주소 검색 시 자동 입력" />
            </div>
            <div className="admin-field">
              <label>경도</label>
              <input readOnly value={item.longitude} placeholder="주소 검색 시 자동 입력" />
            </div>
          </div>
        </section>

        <section className="admin-section">
          <h3>일정 정보</h3>

          <div className="admin-coordinate-grid">
            <div className="admin-field">
              <label>시작일 *</label>
              <input
                type="date"
                required
                value={item.start_date}
                onChange={(e) => updateItem("start_date", e.target.value)}
              />
            </div>
            <div className="admin-field">
              <label>종료일 *</label>
              <input
                type="date"
                required
                min={item.start_date || undefined}
                value={item.end_date}
                onChange={(e) => updateItem("end_date", e.target.value)}
              />
            </div>
          </div>

          <div className="admin-coordinate-grid">
            <div className="admin-field">
              <label>시작 시간</label>
              <input
                type="time"
                value={item.start_time}
                onChange={(e) => updateItem("start_time", e.target.value)}
              />
            </div>
            <div className="admin-field">
              <label>종료 시간</label>
              <input
                type="time"
                value={item.end_time}
                onChange={(e) => updateItem("end_time", e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="admin-section">
          <h3>상세 정보</h3>

          <div className="admin-field">
            <label>참가 신청 링크</label>
            <input
              type="url"
              placeholder="https://example.com"
              value={item.registration_url}
              onChange={(e) => updateItem("registration_url", e.target.value)}
            />
            <small>입력하지 않아도 됩니다.</small>

            <label>설명</label>
            <textarea
              rows={5}
              value={item.description}
              placeholder="클래스에 대한 설명을 입력하세요."
              onChange={(e) => updateItem("description", e.target.value)}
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
              : "단기 클래스 등록하기"}
        </button>
      </form>
    </div>
  );
}

export default ShortTermClassAdminPanel;
