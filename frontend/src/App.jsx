
import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";

import MapView from "./components/MapView";
import AdminPanel from "./components/AdminPanel";
import AdminLogin from "./components/AdminLogin";

import "./App.css";

const API_URL =
  import.meta.env.VITE_API_BASE_URL || "/api";

const DAYS = [
  { value: "", label: "요일 전체" },
  { value: "0", label: "일요일" },
  { value: "1", label: "월요일" },
  { value: "2", label: "화요일" },
  { value: "3", label: "수요일" },
  { value: "4", label: "목요일" },
  { value: "5", label: "금요일" },
  { value: "6", label: "토요일" },
];

const LEVELS = ["초급", "중급", "고급", "전체"];

const ADMIN_TOKEN_KEY = "dance_map_admin_token";

const formatGenre = (genre) => {
  if (!genre) return "";
  return genre.charAt(0).toUpperCase() + genre.slice(1);
};

// 두 좌표 사이의 거리 계산 (km)
const getDistance = (lat1, lng1, lat2, lng2) => {
  const toRad = (value) => (value * Math.PI) / 180;
  const R = 6371;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) ** 2;

  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const NEARBY_RADIUS = 5;

function App() {
  const [academies, setAcademies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [genres, setGenres] = useState([]);

  // 모바일 하단 패널 상태
  // preview: 미리보기
  // expanded: 목록 확장
  // detail: 학원 상세

  const [mobilePanelState, setMobilePanelState] = useState("preview");

  // 모바일 검색 필터 패널
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // 모바일 패널 높이 (화면 높이 대비 %)
  const [listPanelHeight, setListPanelHeight] = useState(45);
  const [detailPanelHeight, setDetailPanelHeight] = useState(65);

  // 현재 드래그 중인 패널 정보
  const panelDragRef = useRef(null);

  // 검색 및 필터
  const [keyword, setKeyword] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedDay, setSelectedDay] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  // 정렬 기준
  const [sortOrder, setSortOrder] = useState("default");

  // 선택된 학원
  const [selectedAcademy, setSelectedAcademy] = useState(null);

  // 지도 영역 검색
  const [mapBounds, setMapBounds] = useState(null);
  const [isAreaSearchActive, setIsAreaSearchActive] = useState(false);
  const [fitBoundsTrigger, setFitBoundsTrigger] = useState(0);

  // 내 위치 및 주변 학원 검색
  const [userLocation, setUserLocation] = useState(null);
  const [isNearbySearchActive, setIsNearbySearchActive] = useState(false);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [locationError, setLocationError] = useState("");

  // 사이드바 크기 조절
  const [sidebarWidth, setSidebarWidth] = useState(30);
  const isResizing = useRef(false);

  // 관리자 화면 상태
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [adminTab, setAdminTab] = useState("register");
  const [editingAcademy, setEditingAcademy] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // 관리자 인증 상태
  const [adminToken, setAdminToken] = useState(null);
  const [adminAuthChecked, setAdminAuthChecked] = useState(false);

  // 삭제 상태
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");


  // 학원 데이터 가져오기
  useEffect(() => {
    const fetchAcademies = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/academies`);

        if (!response.ok) {
          throw new Error("학원 데이터를 불러오지 못했습니다.");
        }

        const data = await response.json();
        setAcademies(data);
      } catch (err) {
        console.error("학원 데이터 조회 오류:", err);
        setError(err.message || "서버 연결에 실패했습니다.");
      } finally {
        setLoading(false);
      }
    };

    fetchAcademies();
  }, [refreshKey]);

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
      console.error("장르 목록 조회 오류:", error);
    }
  };

  fetchGenres();
}, []);

  // 저장된 관리자 JWT 인증 확인
  useEffect(() => {
    let cancelled = false;

    const verifyAdminToken = async () => {
      const savedToken = sessionStorage.getItem(ADMIN_TOKEN_KEY);

      if (!savedToken) {
        if (!cancelled) {
          setAdminAuthChecked(true);
        }
        return;
      }

      try {
        const response = await fetch(`${API_URL}/admin/me`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${savedToken}`,
          },
        });

        if (!response.ok) {
          throw new Error("관리자 인증이 만료되었습니다.");
        }

        if (!cancelled) {
          setAdminToken(savedToken);
        }
      } catch (err) {
        console.error("관리자 인증 확인 실패:", err);
        sessionStorage.removeItem(ADMIN_TOKEN_KEY);

        if (!cancelled) {
          setAdminToken(null);
        }
      } finally {
        if (!cancelled) {
          setAdminAuthChecked(true);
        }
      }
    };

    verifyAdminToken();

    return () => {
      cancelled = true;
    };
  }, []);

  // 검색 및 필터 적용
  const filteredAcademies = useMemo(() => {
    return academies.filter((academy) => {
      const classes = academy.classes || [];
      const searchText = keyword.trim().toLowerCase();

      const matchesKeyword =
        !searchText ||
        academy.name?.toLowerCase().includes(searchText) ||
        academy.address?.toLowerCase().includes(searchText);

      const matchesClass = classes.some((danceClass) => {
        const matchesGenre =
          !selectedGenre || danceClass.genre === selectedGenre;

        const matchesLevel =
          !selectedLevel ||
          danceClass.level === selectedLevel ||
          danceClass.level === "전체";

        const matchesDay =
          selectedDay === "" ||
          danceClass.day_of_week === Number(selectedDay);

        const matchesPrice =
          maxPrice === "" ||
          danceClass.price == null ||
          Number(danceClass.price) <= Number(maxPrice);

        return (
          matchesGenre &&
          matchesLevel &&
          matchesDay &&
          matchesPrice
        );
      });

      const hasClassFilter =
        selectedGenre ||
        selectedLevel ||
        selectedDay !== "" ||
        maxPrice !== "";

      return matchesKeyword && (!hasClassFilter || matchesClass);
    });
  }, [
    academies,
    keyword,
    selectedGenre,
    selectedLevel,
    selectedDay,
    maxPrice,
  ]);

  // 지도 영역 검색 + 정렬
  const visibleAcademies = useMemo(() => {
    let result = filteredAcademies;

    // 내 위치 또는 거리순 정렬 기준으로 학원까지의 거리 계산
if (
  userLocation &&
  (isNearbySearchActive || sortOrder === "distance")
) {
  result = result.map((academy) => {
    const latitude = Number(academy.latitude);
    const longitude = Number(academy.longitude);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return { ...academy, distance: Infinity };
    }

    const distance = getDistance(
      userLocation.latitude,
      userLocation.longitude,
      latitude,
      longitude
    );

    return { ...academy, distance };
  });
}

// 내 주변 학원 검색일 때만 5km 제한 적용
if (isNearbySearchActive) {
  result = result.filter(
    (academy) => academy.distance <= NEARBY_RADIUS
  );
}

    if (isAreaSearchActive && mapBounds) {
      result = result.filter((academy) => {
        const latitude = Number(academy.latitude);
        const longitude = Number(academy.longitude);

        return (
          latitude >= mapBounds.south &&
          latitude <= mapBounds.north &&
          longitude >= mapBounds.west &&
          longitude <= mapBounds.east
        );
      });
    }

    // 거리순 정렬
if (sortOrder === "distance") {
  return [...result].sort(
    (a, b) => a.distance - b.distance
  );
}

    if (sortOrder === "default") {
      return result;
    }

    if (sortOrder === "name-asc") {
      return [...result].sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", "ko")
      );
    }

    if (sortOrder === "name-desc") {
      return [...result].sort((a, b) =>
        (b.name || "").localeCompare(a.name || "", "ko")
      );
    }

    const getLowestPrice = (academy) => {
      const matchingClasses = (academy.classes || []).filter(
        (danceClass) => {
          const matchesGenre =
            !selectedGenre || danceClass.genre === selectedGenre;

          const matchesLevel =
            !selectedLevel ||
            danceClass.level === selectedLevel ||
            danceClass.level === "전체";

          const matchesDay =
            selectedDay === "" ||
            danceClass.day_of_week === Number(selectedDay);

          const matchesPrice =
            maxPrice === "" ||
            danceClass.price == null ||
            Number(danceClass.price) <= Number(maxPrice);

          return (
            matchesGenre &&
            matchesLevel &&
            matchesDay &&
            matchesPrice
          );
        }
      );

      const prices = matchingClasses
        .map((danceClass) => Number(danceClass.price))
        .filter((price) => Number.isFinite(price) && price >= 0);

      return prices.length > 0 ? Math.min(...prices) : null;
    };

    return [...result].sort((a, b) => {
      const priceA = getLowestPrice(a);
      const priceB = getLowestPrice(b);

      if (priceA === null && priceB === null) return 0;
      if (priceA === null) return 1;
      if (priceB === null) return -1;

      if (sortOrder === "price-asc") {
        return priceA - priceB;
      }

      if (sortOrder === "price-desc") {
        return priceB - priceA;
      }

      return 0;
    });
  }, [
    filteredAcademies,
    isAreaSearchActive,
    mapBounds,
    sortOrder,
    selectedGenre,
    selectedLevel,
    selectedDay,
    maxPrice,
    isNearbySearchActive, // 추가
    userLocation,
  ]);

  // 모바일 패널 높이 조절 시작
const handlePanelDragStart = (event, panelType) => {
  if (window.innerWidth > 768) return;

  event.preventDefault();

  event.currentTarget.setPointerCapture(event.pointerId);

  panelDragRef.current = {
    type: panelType,
    startY: event.clientY,
    startHeight:
      panelType === "list"
        ? listPanelHeight
        : detailPanelHeight,
  };
};

// 모바일 패널 높이 조절 중
const handlePanelDragMove = (event) => {
  if (!panelDragRef.current) return;

  const { type, startY, startHeight } = panelDragRef.current;

  const screenHeight = window.innerHeight;
  const deltaPercent =
    ((startY - event.clientY) / screenHeight) * 100;

  const newHeight = Math.min(
    90,
    Math.max(25, startHeight + deltaPercent)
  );

  if (type === "list") {
    setListPanelHeight(newHeight);
  } else {
    setDetailPanelHeight(newHeight);
  }
};

// 드래그 종료
const handlePanelDragEnd = () => {
  panelDragRef.current = null;
};

  // 학원 선택
  const handleSelectAcademy = useCallback((academy) => {
    setSelectedAcademy(academy);
    setMobilePanelState("detail");
  }, []);

  // 지도 영역 변경
  const handleBoundsChange = useCallback((bounds) => {
    setMapBounds(bounds);
  }, []);

  // 내 위치 가져오기 및 주변 학원 검색
  const handleSearchNearby = () => {
    if (!navigator.geolocation) {
      setLocationError("이 브라우저에서는 위치 정보를 사용할 수 없습니다.");
      return;
    }

    setNearbyLoading(true);
    setLocationError("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        setUserLocation(location);
        setIsNearbySearchActive(true);
        setIsAreaSearchActive(false);
        setSelectedAcademy(null);
        setFitBoundsTrigger((prev) => prev + 1);
        setNearbyLoading(false);
      },
      (error) => {
        let message = "위치를 가져오지 못했습니다.";

        if (error.code === 1) {
          message = "위치 정보 접근 권한을 허용해주세요.";
        } else if (error.code === 2) {
          message = "현재 위치를 확인할 수 없습니다.";
        } else if (error.code === 3) {
          message = "위치 정보를 가져오는 시간이 초과되었습니다.";
        }

        setLocationError(message);
        setNearbyLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // 정렬 기준 변경
const handleSortChange = (event) => {
  const nextSortOrder = event.target.value;

  // 다른 정렬 기준은 바로 적용
  if (nextSortOrder !== "distance") {
    setSortOrder(nextSortOrder);
    return;
  }

  // 이미 위치 정보가 있으면 바로 거리순 정렬
  if (userLocation) {
    setSortOrder("distance");
    return;
  }

  // 위치 정보가 없는 경우 현재 위치 요청
  if (!navigator.geolocation) {
    setLocationError("이 브라우저에서는 위치 정보를 사용할 수 없습니다.");
    return;
  }

  setNearbyLoading(true);
  setLocationError("");

  navigator.geolocation.getCurrentPosition(
    (position) => {
      setUserLocation({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      setSortOrder("distance");
      setNearbyLoading(false);
    },
    (error) => {
      let message = "위치를 가져오지 못했습니다.";

      if (error.code === 1) {
        message = "위치 정보 접근 권한을 허용해주세요.";
      } else if (error.code === 2) {
        message = "현재 위치를 확인할 수 없습니다.";
      } else if (error.code === 3) {
        message = "위치 정보를 가져오는 시간이 초과되었습니다.";
      }

      setLocationError(message);
      setNearbyLoading(false);
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    }
  );
};

  const handleShowAll = () => {
  // 검색어 및 상세 조건 필터 초기화
  setKeyword("");
  setSelectedGenre("");
  setSelectedLevel("");
  setSelectedDay("");
  setMaxPrice("");
  setSortOrder("default");

  // 지도 영역 및 주변 검색 초기화
  setIsAreaSearchActive(false);
  setIsNearbySearchActive(false);
  setUserLocation(null);

  // 선택 및 오류 상태 초기화
  setLocationError("");
  setSelectedAcademy(null);

  // 지도 범위를 전체 학원에 맞게 조정
  setFitBoundsTrigger((prev) => prev + 1);
};

  // 현재 지도 영역에서 검색
  const handleSearchThisArea = () => {
    if (!mapBounds) return;

    setIsAreaSearchActive(true);
    setSelectedAcademy(null);
    setFitBoundsTrigger((prev) => prev + 1);
  };

  // 지도 영역 검색 초기화
  const handleResetAreaSearch = () => {
    setIsAreaSearchActive(false);
    setSelectedAcademy(null);
    setFitBoundsTrigger((prev) => prev + 1);
  };

  // 검색 조건 초기화
  const handleResetFilters = () => {
    setKeyword("");
    setSelectedGenre("");
    setSelectedLevel("");
    setSelectedDay("");
    setMaxPrice("");
    setSortOrder("default");
    setSelectedAcademy(null);
    setIsAreaSearchActive(false);
  };

  // 관리자 로그인 화면 진입
  const handleOpenAdmin = () => {
    setIsAdminMode(true);
    setAdminTab("register");
    setEditingAcademy(null);
    setSelectedAcademy(null);
    setDeleteError("");
  };

  // 관리자 로그인 성공
  const handleAdminLoginSuccess = (token) => {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);

    setAdminToken(token);
    setIsAdminMode(true);
    setAdminTab("register");
    setEditingAcademy(null);
    setDeleteError("");
  };

  // 관리자 로그아웃
  const handleAdminLogout = () => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);

    setAdminToken(null);
    setEditingAcademy(null);
    setIsAdminMode(false);
    setDeleteError("");
    setAdminTab("register");
  };

  // 관리자 화면 닫기
  const handleCloseAdmin = () => {
    setIsAdminMode(false);
    setEditingAcademy(null);
    setDeleteError("");
  };

  // 등록 또는 수정 성공
  const handleAdminSuccess = () => {
    setEditingAcademy(null);
    setAdminTab("manage");
    setDeleteError("");
    setRefreshKey((prev) => prev + 1);
  };

  // 학원 수정 시작
  const handleEditAcademy = (academy) => {
    setEditingAcademy(academy);
    setDeleteError("");
  };

  // 학원 수정 취소
  const handleCancelEdit = () => {
    setEditingAcademy(null);
  };

  // 관리자 탭 변경
  const handleChangeAdminTab = (tab) => {
    setAdminTab(tab);
    setEditingAcademy(null);
    setDeleteError("");
  };

  // 학원 삭제
  const handleDeleteAcademy = async (academy) => {
    const confirmed = window.confirm(
      `"${academy.name}" 학원을 삭제할까요?\n\n연결된 수업 정보도 함께 삭제되며, 이 작업은 되돌릴 수 없습니다.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(academy.id);
      setDeleteError("");

      const response = await fetch(
        `${API_URL}/academies/${academy.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${adminToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "학원 삭제에 실패했습니다.");
      }

      setEditingAcademy(null);

      if (selectedAcademy?.id === academy.id) {
        setSelectedAcademy(null);
      }

      setRefreshKey((prev) => prev + 1);
    } catch (err) {
      console.error("학원 삭제 오류:", err);
      setDeleteError(err.message || "학원 삭제에 실패했습니다.");
    } finally {
      setDeletingId(null);
    }
  };

  // 사이드바 크기 조절 시작
  const handleResizeStart = (event) => {
    event.preventDefault();
    isResizing.current = true;

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  // 사이드바 크기 조절 이벤트
  useEffect(() => {
    const handleMouseMove = (event) => {
      if (!isResizing.current) return;

      const newWidth = (event.clientX / window.innerWidth) * 100;
      setSidebarWidth(Math.min(45, Math.max(18, newWidth)));
    };

    const handleMouseUp = () => {
      if (!isResizing.current) return;

      isResizing.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);

      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, []);

  // 선택된 학원과 최신 데이터 동기화
  useEffect(() => {
    if (!selectedAcademy) return;

    const updatedAcademy = academies.find(
      (academy) => academy.id === selectedAcademy.id
    );

    setSelectedAcademy(updatedAcademy || null);
  }, [academies]);

  return (
    <div className={`app-layout mobile-panel-${mobilePanelState} ${
                      isAdminMode ? "admin-mode" : ""
                  }`}>
      {/* 왼쪽: 검색 및 학원 목록 */}
      <aside
        className={`sidebar ${
  selectedAcademy ? "detail-open" : ""
} ${isMobileFilterOpen ? "filter-open" : ""}`}

  style={{
    width: `${sidebarWidth}%`,
    "--mobile-panel-height": `${listPanelHeight}dvh`,
  }}
      >
      <div
        className="mobile-sheet-handle"
        onPointerDown={(event) =>
          handlePanelDragStart(event, "list")
        }
        onPointerMove={handlePanelDragMove}
        onPointerUp={handlePanelDragEnd}
        onPointerCancel={handlePanelDragEnd}
      >
        <button
          type="button"
          onClick={() => {
            setMobilePanelState((prev) =>
              prev === "expanded" ? "preview" : "expanded"
            );
          }}
          aria-label={
            mobilePanelState === "expanded"
              ? "목록 접기"
              : "목록 펼치기"
          }
        >
          <span />
          <span className="mobile-sheet-handle-text">
            {mobilePanelState === "expanded"
              ? "목록 접기"
              : "학원 목록 보기"}
          </span>
        </button>
      </div>
        
        <div className="sidebar-content">
  <header className="sidebar-header">
    <div className="sidebar-header-top">
      <div>
        <div className="logo">DANCE MAP</div>
        <p>Find Your Dance Academy</p>
      </div>

      <button
        type="button"
        className="admin-toggle-button"
        onClick={isAdminMode ? handleCloseAdmin : handleOpenAdmin}
      >
        {isAdminMode ? "학원 목록" : "관리자 전환"}
      </button>
    </div>
  </header>

  {isAdminMode ? (
            !adminAuthChecked ? (
              <div className="empty-message">
                관리자 인증을 확인하고 있습니다...
              </div>
            ) : !adminToken ? (
              <AdminLogin
                onLoginSuccess={handleAdminLoginSuccess}
                onCancel={handleCloseAdmin}
              />
            ) : (
              <div className="admin-container">
                <div className="admin-session-bar">
                  <span>관리자 로그인 상태</span>
                  <button onClick={handleAdminLogout}>
                    로그아웃
                  </button>
                </div>

                <div className="admin-tabs">
                  <button
                    className={`admin-tab ${
                      adminTab === "register" ? "active" : ""
                    }`}
                    onClick={() => handleChangeAdminTab("register")}
                  >
                    학원 등록
                  </button>

                  <button
                    className={`admin-tab ${
                      adminTab === "manage" ? "active" : ""
                    }`}
                    onClick={() => handleChangeAdminTab("manage")}
                  >
                    학원 관리
                    <span>{academies.length}</span>
                  </button>
                </div>

                {adminTab === "register" || editingAcademy ? (
                  <AdminPanel
                    key={
                      editingAcademy
                        ? `edit-${editingAcademy.id}`
                        : "create"
                    }
                    mode={editingAcademy ? "edit" : "create"}
                    initialAcademy={editingAcademy}
                    adminToken={adminToken}
                    onSuccess={handleAdminSuccess}
                    onCancel={() => {
                      if (editingAcademy) {
                        handleCancelEdit();
                      } else {
                        handleCloseAdmin();
                      }
                    }}
                  />
                ) : (
                  <section className="academy-management">
                    <div className="management-heading">
                      <div>
                        <h2>등록된 학원</h2>
                        <p>
                          학원 정보를 수정하거나 삭제할 수 있습니다.
                        </p>
                      </div>

                      <span className="management-count">
                        {academies.length}개
                      </span>
                    </div>

                    {deleteError && (
                      <div className="admin-error">
                        {deleteError}
                      </div>
                    )}

                    {loading ? (
                      <div className="empty-message">
                        학원 정보를 불러오는 중입니다.
                      </div>
                    ) : error ? (
                      <div className="error-message">
                        {error}
                        <button
                          onClick={() =>
                            setRefreshKey((prev) => prev + 1)
                          }
                        >
                          다시 시도
                        </button>
                      </div>
                    ) : academies.length === 0 ? (
                      <div className="empty-message">
                        아직 등록된 학원이 없습니다.
                      </div>
                    ) : (
                      <div className="management-list">
                        {academies.map((academy) => (
                          <article
                            className="management-card"
                            key={academy.id}
                          >
                            <div className="management-card-info">
                              <h3>{academy.name}</h3>
                              <p>{academy.address}</p>

                              {academy.phone && (
                                <p>
                                  전화번호: {academy.phone}
                                </p>
                              )}

                              <div className="management-tags">
                                {[
                                  ...new Set(
                                    (academy.classes || []).map(
                                      (item) => item.genre
                                    )
                                  ),
                                ].map((genre) => (
                                  <span key={genre}>{formatGenre(genre)}</span>
                                ))}

                                {(!academy.classes ||
                                  academy.classes.length === 0) && (
                                  <span>등록된 수업 없음</span>
                                )}
                              </div>

                              <p className="management-class-count">
                                수업 {academy.classes?.length || 0}개
                              </p>
                            </div>

                            <div className="management-actions">
                              <button
                                className="management-edit-button"
                                onClick={() =>
                                  handleEditAcademy(academy)
                                }
                                disabled={deletingId === academy.id}
                              >
                                수정
                              </button>

                              <button
                                className="management-delete-button"
                                onClick={() =>
                                  handleDeleteAcademy(academy)
                                }
                                disabled={deletingId === academy.id}
                              >
                                {deletingId === academy.id
                                  ? "삭제 중..."
                                  : "삭제"}
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </div>
            )
          ) : (
            <>
              {/* 검색 영역 */}
              <section className="search-section">
                <h2>댄스학원 찾기</h2>

                <input
                  className="search-input"
                  type="text"
                  placeholder="학원명 또는 주소 검색"
                  value={keyword}
                  onChange={(event) =>
                    setKeyword(event.target.value)
                  }
                />
              </section>

              {/* 필터 영역 */}
              <section className="filter-section">
                <div className="section-heading">
                  <h3>검색 조건</h3>
                  <button
                    className="reset-button"
                    onClick={handleResetFilters}
                  >
                    초기화
                  </button>
                </div>

                <div className="filter-group">
                  <label htmlFor="genre-filter">장르</label>
                  <select
                    id="genre-filter"
                    value={selectedGenre}
                    onChange={(event) =>
                      setSelectedGenre(event.target.value)
                    }
                  >
                    <option value="">전체 장르</option>
                    {genres.map((genre) => (
                      <option key={genre.id} value={genre.name}>
                        {genre.name.charAt(0).toUpperCase() + genre.name.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-group">
                  <label htmlFor="level-filter">난이도</label>
                  <select
                    id="level-filter"
                    value={selectedLevel}
                    onChange={(event) =>
                      setSelectedLevel(event.target.value)
                    }
                  >
                    <option value="">전체 난이도</option>
                    {LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-group">
                  <label htmlFor="day-filter">수업 요일</label>
                  <select
                    id="day-filter"
                    value={selectedDay}
                    onChange={(event) =>
                      setSelectedDay(event.target.value)
                    }
                  >
                    {DAYS.map((day) => (
                      <option key={day.value} value={day.value}>
                        {day.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-group">
                  <label htmlFor="price-filter">최대 수강료</label>
                  <div className="price-input-wrapper">
                    <input
                      id="price-filter"
                      type="number"
                      min="0"
                      placeholder="금액 입력"
                      value={maxPrice}
                      onChange={(event) =>
                        setMaxPrice(event.target.value)
                      }
                    />
                    <span>원</span>
                  </div>
                </div>
              </section>

              {/* 학원 목록 */}
              <section className="academy-section">
                <div className="section-heading academy-list-heading">
                  <div className="academy-list-title">
                    <h3>학원 목록</h3>
                    <span className="academy-count">
                      {visibleAcademies.length}개
                    </span>
                  </div>

                  <select
                    className="sort-select"
                    aria-label="학원 정렬 기준"
                    value={sortOrder}
                    onChange={handleSortChange}
                  >
                    <option value="default">기본순</option>
                    <option value="distance">거리순</option>
                    <option value="price-asc">금액 낮은순</option>
                    <option value="price-desc">금액 높은순</option>
                    <option value="name-asc">이름순</option>
                    <option value="name-desc">이름 역순</option>
                  </select>
                </div>

                {(
                  isAreaSearchActive ||
                  isNearbySearchActive ||
                  keyword.trim() !== "" ||
                  selectedGenre !== "" ||
                  selectedLevel !== "" ||
                  selectedDay !== "" ||
                  maxPrice !== ""
                ) && (
                  <div className="area-search-status">
                    <span>
                      {isNearbySearchActive
                        ? "내 주변 학원 검색 중"
                        : isAreaSearchActive
                        ? "현재 지도 영역 검색 중"
                        : "검색 조건 적용 중"}
                    </span>

                    <button
                      type="button"
                      onClick={handleShowAll}
                    >
                      전체 지역 보기
                    </button>
                  </div>
                )}

                {loading ? (
                  <div className="empty-message">
                    학원 정보를 불러오는 중입니다.
                  </div>
                ) : error ? (
                  <div className="error-message">
                    {error}
                    <button
                      onClick={() =>
                        setRefreshKey((prev) => prev + 1)
                      }
                    >
                      다시 시도
                    </button>
                  </div>
                ) : visibleAcademies.length === 0 ? (
                  <div className="empty-message">
                    검색 조건에 맞는 학원이 없습니다.
                  </div>
                ) : (
                  <div className="academy-list">
                    {visibleAcademies.map((academy) => (
                      <button
                        key={academy.id}
                        className={`academy-card ${
                          selectedAcademy?.id === academy.id
                            ? "selected"
                            : ""
                        }`}
                        onClick={() =>
                          handleSelectAcademy(academy)
                        }
                      >
                        <div className="academy-card-header">
                          <h4>{academy.name}</h4>
                        </div>

                        <p className="academy-address">
                          {academy.address}
                        </p>

                        <div className="academy-genres">
                          {(academy.classes || []).map(
                            (danceClass, index) => (
                              <span
                                key={`${academy.id}-${index}`}
                                className="genre-tag"
                              >
                                {formatGenre(danceClass.genre)}
                              </span>
                            )
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </aside>

      {/* 왼쪽 사이드바 크기 조절 */}
      <div
        className="resize-handle"
        onMouseDown={handleResizeStart}
      />

      {/* 가운데: 학원 상세 정보 패널 */}
      {!isAdminMode && (
        <aside
          className={`detail-panel ${
            selectedAcademy ? "visible" : ""
          }`}
          style={{
            left: `calc(${sidebarWidth}% + 7px)`,
            "--mobile-panel-height": `${detailPanelHeight}dvh`,
                 }}
        >
          {selectedAcademy && (
            <>
            <div
              className="mobile-detail-handle"
              onPointerDown={(event) =>
                handlePanelDragStart(event, "detail")
              }
              onPointerMove={handlePanelDragMove}
              onPointerUp={handlePanelDragEnd}
              onPointerCancel={handlePanelDragEnd}
            >
              <span />
            </div>


            <div className="detail-panel-content">
              <div className="detail-panel-header">
                <div>
                  <span className="detail-eyebrow">
                    ACADEMY INFORMATION
                  </span>
                  <h2>{selectedAcademy.name}</h2>
                </div>

                <button
                  className="detail-close-button"
                  onClick={() => {setSelectedAcademy(null);
                    setMobilePanelState("preview");
                  }}
                  aria-label="상세 정보 닫기"
                >
                  ×
                </button>
              </div>

              {/* 기본 정보 */}
              <div className="detail-basic-info">
                <div className="detail-info-row">
                  <span>주소</span>
                  <p>{selectedAcademy.address || "정보 없음"}</p>
                </div>

                <div className="detail-info-row">
                  <span>전화번호</span>
                  <p>{selectedAcademy.phone || "정보 없음"}</p>
                </div>

                {selectedAcademy.website && (
                  <div className="detail-info-row">
                    <span>웹사이트</span>
                    <p>
                      <a
                        href={selectedAcademy.website}
                        target="_blank"
                        rel="noreferrer"
                      >
                        바로가기 ↗
                      </a>
                    </p>
                  </div>
                )}
              </div>

              {/* 수업 정보 */}
              <section className="detail-class-section">
                <div className="detail-class-heading">
                  <h3>수업 정보</h3>
                  <span>
                    {selectedAcademy.classes?.length || 0}개
                  </span>
                </div>

                {!selectedAcademy.classes?.length ? (
                  <p className="detail-empty">
                    등록된 수업 정보가 없습니다.
                  </p>
                ) : (
                  <div className="detail-class-list">
                    {selectedAcademy.classes.map(
                      (danceClass, index) => {
                        const dayLabel =
                          danceClass.day_of_week == null
                            ? "미정"
                            : DAYS.find(
                                (day) =>
                                  day.value ===
                                  String(danceClass.day_of_week)
                              )?.label || "미정";

                        return (
                          <article
                            className="detail-class-card"
                            key={`${selectedAcademy.id}-${index}`}
                          >
                            <div className="detail-class-card-top">
                              <strong>{formatGenre(danceClass.genre)}</strong>
                              <span>
                                {danceClass.level || "난이도 미정"}
                              </span>
                            </div>

                            <div className="detail-class-meta">
                              <div>
                                <span>요일</span>
                                <p>{dayLabel}</p>
                              </div>

                              <div>
                                <span>시간</span>
                                <p>
                                  {danceClass.start_time || "미정"}
                                  {" ~ "}
                                  {danceClass.end_time || "미정"}
                                </p>
                              </div>

                              <div>
                                <span>수강료</span>
                                <p className="detail-class-price">
                                  {danceClass.price == null
                                    ? "문의"
                                    : `${Number(
                                        danceClass.price
                                      ).toLocaleString()}원`}
                                </p>
                              </div>
                            </div>
                          </article>
                        );
                      }
                    )}
                  </div>
                )}
              </section>
            </div>
            </>
          )}
        </aside>
      )}

      {/* 오른쪽: 지도 영역 */}
      <main className="map-area">
        
      {/* 모바일 전용 검색 컨트롤 */}
      {!isAdminMode && (
        <div className="mobile-map-search">
          <input
            type="text"
            placeholder="학원명 또는 주소 검색"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />

          <button
            type="button"
            className="mobile-filter-icon"
            onClick={() => setIsMobileFilterOpen(true)}
            aria-label="상세 검색 조건 열기"
            title="상세 검색 조건"
          >
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <line x1="4" y1="6" x2="20" y2="6" />
              <circle cx="9" cy="6" r="2" fill="white" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <circle cx="15" cy="12" r="2" fill="white" />
              <line x1="4" y1="18" x2="20" y2="18" />
              <circle cx="11" cy="18" r="2" fill="white" />
            </svg>
          </button>
        </div>
      )}

      {/* 모바일 상세 검색 조건 패널 */}
      {!isAdminMode && isMobileFilterOpen && (
        <div
          className="mobile-filter-overlay"
          onClick={() => setIsMobileFilterOpen(false)}
        >
          <section
            className="mobile-filter-sheet"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mobile-filter-sheet-header">
              <h2>상세 검색 조건</h2>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
              >
                ×
              </button>
            </div>

            <div className="mobile-filter-sheet-content">
              {/* 장르 */}
              <div className="mobile-filter-group">
                <label htmlFor="mobile-genre-filter">장르</label>
                <select
                  id="mobile-genre-filter"
                  value={selectedGenre}
                  onChange={(event) => setSelectedGenre(event.target.value)}
                >
                  <option value="">전체 장르</option>
                  {genres.map((genre) => (
                    <option key={genre.id} value={genre.name}>
                      {formatGenre(genre.name)}
                    </option>
                  ))}
                </select>
              </div>

              {/* 난이도 */}
              <div className="mobile-filter-group">
                <label htmlFor="mobile-level-filter">난이도</label>
                <select
                  id="mobile-level-filter"
                  value={selectedLevel}
                  onChange={(event) => setSelectedLevel(event.target.value)}
                >
                  <option value="">전체 난이도</option>
                  {LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </div>

              {/* 수업 요일 */}
              <div className="mobile-filter-group">
                <label htmlFor="mobile-day-filter">수업 요일</label>
                <select
                  id="mobile-day-filter"
                  value={selectedDay}
                  onChange={(event) => setSelectedDay(event.target.value)}
                >
                  {DAYS.map((day) => (
                    <option key={day.value} value={day.value}>
                      {day.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 최대 수강료 */}
              <div className="mobile-filter-group">
                <label htmlFor="mobile-price-filter">최대 수강료</label>
                <div className="mobile-price-input">
                  <input
                    id="mobile-price-filter"
                    type="number"
                    min="0"
                    placeholder="금액 입력"
                    value={maxPrice}
                    onChange={(event) => setMaxPrice(event.target.value)}
                  />
                  <span>원</span>
                </div>
              </div>
            </div>

            <div className="mobile-filter-actions">
              <button
                type="button"
                className="mobile-filter-reset"
                onClick={handleResetFilters}
              >
                초기화
              </button>
              <button
                type="button"
                className="mobile-filter-apply"
                onClick={() => setIsMobileFilterOpen(false)}
              >
                {visibleAcademies.length}개 학원 보기
              </button>
            </div>
          </section>
        </div>
      )}

        <div className="map-search-control">
          <button
            className="search-area-button"
            onClick={handleSearchThisArea}
            disabled={!mapBounds}
          >
            <span className="search-area-icon">⌖</span>
            이 지역으로 검색
          </button>

          <button
            className="search-area-button"
            onClick={handleSearchNearby}
            disabled={nearbyLoading}
          >
            {nearbyLoading ? "위치 확인 중..." : "내 주변 학원 찾기"}
          </button>

          {locationError && (
            <p className="location-error">{locationError}</p>
          )}
        </div>

        <div className="map-wrapper">
          <MapView
             academies={visibleAcademies}
              onSelect={handleSelectAcademy}
              selectedAcademyId={selectedAcademy?.id}
              sidebarWidth={sidebarWidth}
              onBoundsChange={handleBoundsChange}
              fitBoundsTrigger={fitBoundsTrigger}
              userLocation={userLocation}
          />
        </div>
      </main>
    </div>
  );
}

export default App;
