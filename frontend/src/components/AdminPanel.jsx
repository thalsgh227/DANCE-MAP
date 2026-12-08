
import { useState, useEffect } from "react";
import { loadKakaoSDK } from "../utils/kakao";

const API_URL =
  import.meta.env.VITE_API_BASE_URL || "/api";

const createEmptyClass = () => ({
  genre: "",
  class_name: "",
  teacher_name: "",
  level: "초급",
  day_of_week: "",
  start_time: "",
  end_time: "",
  price: "",
});

function AdminPanel({
  mode = "create",
  initialAcademy = null,
  adminToken,
  onSuccess,
  onCancel,
}) {
  const isEditMode = mode === "edit";

  const [academy, setAcademy] = useState(() => ({
    name: initialAcademy?.name || "",
    address: initialAcademy?.address || "",
    latitude: initialAcademy?.latitude ?? "",
    longitude: initialAcademy?.longitude ?? "",
    phone: initialAcademy?.phone || "",
    website: initialAcademy?.website || "",
  }));

  const [classes, setClasses] = useState(() => {
    if (initialAcademy?.classes?.length) {
      return initialAcademy.classes.map((item) => ({
        genre: item.genre || "",
        class_name: item.class_name || "",
        teacher_name: item.teacher_name || "",
        level: item.level || "초급",
        day_of_week:
          item.day_of_week == null
            ? ""
            : String(item.day_of_week),
        start_time: item.start_time || "",
        end_time: item.end_time || "",
        price: item.price == null ? "" : String(item.price),
      }));
    }

    return [createEmptyClass()];
  });

  const [searchingAddress, setSearchingAddress] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const [genres, setGenres] = useState([]);
  const [newGenreName, setNewGenreName] = useState("");
  const [addingGenre, setAddingGenre] = useState(false);
  const [loadingGenres, setLoadingGenres] = useState(true);

  const [editingGenreId, setEditingGenreId] = useState(null);
const [editingGenreName, setEditingGenreName] = useState("");
const [savingGenre, setSavingGenre] = useState(false);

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

const handleAddGenre = async (classIndex) => {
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

    setGenres((prev) => [...prev, data.genre]);

    // 현재 작성 중인 수업에 새 장르 자동 선택
    updateClass(classIndex, "genre", data.genre.name);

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

const handleUpdateGenre = async (genreId) => {
  const name = editingGenreName.trim();

  if (!name) {
    setMessage("장르 이름을 입력해 주세요.");
    setMessageType("error");
    return;
  }

  try {
    setSavingGenre(true);
    setMessage("");

    const response = await fetch(`${API_URL}/genres/${genreId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ name }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "장르 수정에 실패했습니다.");
    }

    const updatedName = data.genre.name;

    setGenres((prev) =>
      prev.map((genre) =>
        genre.id === genreId
          ? { ...genre, name: updatedName }
          : genre
      )
    );

    // 현재 작성 중인 수업에도 변경된 이름 반영
    setClasses((prev) =>
      prev.map((item) =>
        item.genre === genres.find((g) => g.id === genreId)?.name
          ? { ...item, genre: updatedName }
          : item
      )
    );

    setEditingGenreId(null);
    setEditingGenreName("");
    setMessage("장르 이름이 수정되었습니다.");
    setMessageType("success");

  } catch (error) {
    setMessage(error.message);
    setMessageType("error");
  } finally {
    setSavingGenre(false);
  }
};

const handleDeleteGenre = async (genre) => {
  const confirmed = window.confirm(
    `"${genre.name}" 장르를 삭제하시겠습니까?\n이 장르를 사용하는 수업이나 이벤트에 영향이 있을 수 있습니다.`
  );

  if (!confirmed) return;

  try {
    setMessage("");

    const response = await fetch(`${API_URL}/genres/${genre.id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.detail || "장르 삭제에 실패했습니다.");
    }

    setGenres((prev) =>
      prev.filter((item) => item.id !== genre.id)
    );

    // 현재 작성 중인 수업에서 해당 장르 선택 해제
    setClasses((prev) =>
      prev.map((item) =>
        item.genre === genre.name
          ? { ...item, genre: "" }
          : item
      )
    );

    setMessage("장르가 삭제되었습니다.");
    setMessageType("success");

  } catch (error) {
    setMessage(error.message);
    setMessageType("error");
  }
};

  const updateAcademy = (field, value) => {
    setAcademy((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // 주소로 좌표 검색
  const handleAddressSearch = async () => {
    const address = academy.address.trim();

    if (!address) {
      setMessage("먼저 주소를 입력해 주세요.");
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

          setAcademy((prev) => ({
            ...prev,
            latitude: location.y,
            longitude: location.x,
          }));

          setMessage("주소 검색 성공! 좌표가 입력되었습니다.");
          setMessageType("success");
        } else if (
          status === kakao.maps.services.Status.ZERO_RESULT
        ) {
          setMessage("검색 결과가 없습니다. 주소를 확인해 주세요.");
          setMessageType("error");
        } else {
          setMessage("주소 검색 중 오류가 발생했습니다.");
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

  // 수업 입력
  const updateClass = (index, field, value) => {
    setClasses((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  // 수업 추가
  const addClass = () => {
    setClasses((prev) => [...prev, createEmptyClass()]);
  };

  // 수업 삭제
  const removeClass = (index) => {
    setClasses((prev) =>
      prev.filter((_, i) => i !== index)
    );
  };

  // 학원 등록 또는 수정
  const handleSubmit = async (event) => {
    event.preventDefault();

    setMessage("");
    setMessageType("");

    if (!academy.latitude || !academy.longitude) {
      setMessage("주소 검색을 통해 좌표를 먼저 입력해 주세요.");
      setMessageType("error");
      return;
    }

    const payload = {
      name: academy.name.trim(),
      address: academy.address.trim(),
      latitude: Number(academy.latitude),
      longitude: Number(academy.longitude),
      phone: academy.phone.trim() || null,
      website: academy.website.trim() || null,

      classes: classes.map((item) => ({
        genre: item.genre.trim(),
        class_name: item.class_name.trim() || null,
        teacher_name: item.teacher_name.trim() || null,
        level: item.level,
        day_of_week:
          item.day_of_week === ""
            ? null
            : Number(item.day_of_week),
        start_time: item.start_time || null,
        end_time: item.end_time || null,
        price:
          item.price === "" ? null : Number(item.price),
      })),
    };

    try {
      setSubmitting(true);

      const url = isEditMode
        ? `${API_URL}/academies/${initialAcademy.id}`
        : `${API_URL}/academies`;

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
      console.error("학원 저장 오류:", error);

      setMessage(
        error.message ||
          `학원 ${isEditMode ? "수정" : "등록"}에 실패했습니다.`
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
          <h2>{isEditMode ? "학원 정보 수정" : "학원 등록"}</h2>
          <p>
            {isEditMode
              ? "학원과 수업 정보를 수정하세요."
              : "새로운 댄스학원 정보를 입력하세요."}
          </p>
        </div>

        <button
          type="button"
          className="admin-back-button"
          onClick={onCancel}
        >
          {isEditMode ? "목록으로" : "돌아가기"}
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {/* 기본 정보 */}
        <section className="admin-section">
          <h3>기본 정보</h3>

          <div className="admin-field">
            <label>학원명 *</label>
            <input
              type="text"
              required
              maxLength={100}
              placeholder="예: DANCE STUDIO"
              value={academy.name}
              onChange={(e) =>
                updateAcademy("name", e.target.value)
              }
            />
          </div>

          <div className="admin-field">
            <label>주소 *</label>

            <div className="address-search-row">
              <input
                type="text"
                required
                placeholder="도로명 또는 지번 주소"
                value={academy.address}
                onChange={(e) => {
                  updateAcademy("address", e.target.value);
                  updateAcademy("latitude", "");
                  updateAcademy("longitude", "");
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
              <label>위도 *</label>
              <input
                type="number"
                step="any"
                required
                readOnly
                placeholder="주소 검색으로 자동 입력"
                value={academy.latitude}
              />
            </div>

            <div className="admin-field">
              <label>경도 *</label>
              <input
                type="number"
                step="any"
                required
                readOnly
                placeholder="주소 검색으로 자동 입력"
                value={academy.longitude}
              />
            </div>
          </div>

          <div className="admin-field">
            <label>전화번호</label>
            <input
              type="tel"
              placeholder="전화번호"
              value={academy.phone}
              onChange={(e) =>
                updateAcademy("phone", e.target.value)
              }
            />
          </div>

          <div className="admin-field">
            <label>웹사이트</label>
            <input
              type="url"
              placeholder="https://example.com"
              value={academy.website}
              onChange={(e) =>
                updateAcademy("website", e.target.value)
              }
            />
          </div>
        </section>

        {/* 수업 정보 */}
        <section className="admin-section">
          <div className="admin-class-heading">
            <h3>수업 정보</h3>

            <button
              type="button"
              className="add-class-button"
              onClick={addClass}
            >
              + 수업 추가
            </button>
          </div>

          <div className="genre-management-list">
  <h4>등록된 장르 관리</h4>

  {genres.map((genre) => (
    <div
      key={genre.id}
      className="genre-management-item"
    >
      {editingGenreId === genre.id ? (
        <>
          <input
            type="text"
            value={editingGenreName}
            maxLength={50}
            onChange={(e) =>
              setEditingGenreName(e.target.value)
            }
          />

          <button
            type="button"
            className="add-class-button"
            disabled={savingGenre}
            onClick={() => handleUpdateGenre(genre.id)}
          >
            {savingGenre ? "저장 중..." : "저장"}
          </button>

          <button
            type="button"
            className="remove-class-button"
            onClick={() => {
              setEditingGenreId(null);
              setEditingGenreName("");
            }}
          >
            취소
          </button>
        </>
      ) : (
        <>
          <span>{genre.name}</span>

          <div className="genre-management-actions">
            <button
              type="button"
              className="add-class-button"
              onClick={() => {
                setEditingGenreId(genre.id);
                setEditingGenreName(genre.name);
              }}
            >
              수정
            </button>

            <button
              type="button"
              className="remove-class-button"
              onClick={() => handleDeleteGenre(genre)}
            >
              삭제
            </button>
          </div>
        </>
      )}
    </div>
  ))}
</div>
          {classes.length === 0 && (
            <p className="admin-no-classes">
              등록할 수업이 없습니다. 수업 추가 버튼으로 추가할 수 있습니다.
            </p>
          )}

          {classes.map((item, index) => (
            <div className="admin-class-card" key={index}>
              <div className="admin-class-card-heading">
                <strong>수업 {index + 1}</strong>

                <button
                  type="button"
                  className="remove-class-button"
                  onClick={() => removeClass(index)}
                >
                  삭제
                </button>
              </div>

              <div className="admin-field">
                <label>장르 *</label>

                <select
                    required
                    value={item.genre}
                    onChange={(e) =>
                    updateClass(index, "genre", e.target.value)
                    }
                >
                    <option value="">장르 선택</option>

                    {genres.map((genre) => (
                    <option key={genre.id} value={genre.name}>
                        {genre.name.charAt(0).toUpperCase() +
                        genre.name.slice(1)}
                    </option>
                    ))}

                    {/* 기존 데이터에만 존재하는 장르도 표시 */}
                    {item.genre &&
                    !genres.some((genre) => genre.name === item.genre) && (
                        <option value={item.genre}>
                        {item.genre}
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
                    onClick={() => handleAddGenre(index)}
                    disabled={addingGenre || loadingGenres}
                    >
                    {addingGenre ? "추가 중..." : "+ 장르 추가"}
                    </button>
                </div>
                </div>
                  
                <div className="admin-field">
                  <label>수업 이름</label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="BASIC KRUMP"
                    value={item.class_name}
                    onChange={(e) =>
                      updateClass(index, "class_name", e.target.value)
                    }
                  />
                </div>

                <div className="admin-field">
                  <label>선생님 이름</label>
                  <input
                    type="text"
                    maxLength={50}
                    placeholder="예: 홍길동"
                    value={item.teacher_name}
                    onChange={(e) =>
                      updateClass(index, "teacher_name", e.target.value)
                    }
                  />
                </div>

              <div className="admin-field">
                <label>난이도 *</label>
                <select
                  required
                  value={item.level}
                  onChange={(e) =>
                    updateClass(index, "level", e.target.value)
                  }
                >
                  <option value="초급">초급</option>
                  <option value="중급">중급</option>
                  <option value="고급">고급</option>
                  <option value="전체">전체</option>
                </select>
              </div>

              <div className="admin-field">
                <label>요일</label>
                <select
                  value={item.day_of_week}
                  onChange={(e) =>
                    updateClass(index, "day_of_week", e.target.value)
                  }
                >
                  <option value="">요일 미정</option>
                  <option value="0">일요일</option>
                  <option value="1">월요일</option>
                  <option value="2">화요일</option>
                  <option value="3">수요일</option>
                  <option value="4">목요일</option>
                  <option value="5">금요일</option>
                  <option value="6">토요일</option>
                </select>
              </div>

              <div className="admin-coordinate-grid">
                <div className="admin-field">
                  <label>시작 시간</label>
                  <input
                    type="time"
                    value={item.start_time}
                    onChange={(e) =>
                      updateClass(index, "start_time", e.target.value)
                    }
                  />
                </div>

                <div className="admin-field">
                  <label>종료 시간</label>
                  <input
                    type="time"
                    value={item.end_time}
                    onChange={(e) =>
                      updateClass(index, "end_time", e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="admin-field">
                <label>수강료 (원)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="예: 150000"
                  value={item.price}
                  onChange={(e) =>
                    updateClass(index, "price", e.target.value)
                  }
                />
              </div>
            </div>
          ))}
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
              : "학원 등록하기"}
        </button>
      </form>
    </div>
  );
}

export default AdminPanel;
