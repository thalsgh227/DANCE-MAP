import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";

import MapView from "./components/MapView";
import AdminPanel from "./components/AdminPanel";
import EventAdminPanel from "./components/EventAdminPanel";
import AdminLogin from "./components/AdminLogin";
import ShortTermClassAdminPanel from "./components/ShortTermClassAdminPanel";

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

function App() {
  const [academies, setAcademies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [academyContentType, setAcademyContentType] = useState("academy");

  const [shortTermSortOrder, setShortTermSortOrder] = useState("default");

  const [lastUpdated, setLastUpdated] = useState("");

  // 현재 지도 모드
const [mapMode, setMapMode] = useState("academy");

// 행사 데이터
const [events, setEvents] = useState([]);
const [shortTermClasses, setShortTermClasses] = useState([]);
const [selectedShortTermClass, setSelectedShortTermClass] = useState(null);
const [eventLoading, setEventLoading] = useState(true);
const [eventError, setEventError] = useState("");

const [adminShortTermClasses, setAdminShortTermClasses] = useState([]);
const [adminShortTermLoading, setAdminShortTermLoading] = useState(false);
const [adminShortTermError, setAdminShortTermError] = useState("");
const [editingShortTermClass, setEditingShortTermClass] = useState(null);

// 관리자 행사 데이터 (종료된 행사 포함)
const [adminEvents, setAdminEvents] = useState([]);
const [adminEventLoading, setAdminEventLoading] = useState(false);
const [adminEventError, setAdminEventError] = useState("");

// 행사 검색 및 필터
const [eventKeyword, setEventKeyword] = useState("");
const [eventCategory, setEventCategory] = useState("");
const [eventGenre, setEventGenre] = useState("");

// 행사 정렬 기준
const [eventSortOrder, setEventSortOrder] = useState("date-asc");
const [eventSortLoading, setEventSortLoading] = useState(false);

// 행사 선택
const [selectedEvent, setSelectedEvent] = useState(null);

// 행사 지도 영역 검색
const [isEventAreaSearchActive, setIsEventAreaSearchActive] =
  useState(false);

// 행사 주변 검색
const [isEventNearbySearchActive, setIsEventNearbySearchActive] =
  useState(false);
const [eventNearbyLoading, setEventNearbyLoading] = useState(false);

const [genres, setGenres] = useState([]);

  // 모바일 하단 패널 상태
  // preview: 미리보기
  // expanded: 목록 확장
  // detail: 학원 상세

const [mobilePanelState, setMobilePanelState] = useState("preview");

  // 모바일 검색 필터 패널
const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // 모바일 패널 높이 (화면 높이 대비 %)
const [listPanelHeight, setListPanelHeight] = useState(37);
const [detailPanelHeight, setDetailPanelHeight] = useState(37);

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

const [selectedClassDay, setSelectedClassDay] = useState("");

  // 지도 영역 검색
const [mapBounds, setMapBounds] = useState(null);
const [isAreaSearchActive, setIsAreaSearchActive] = useState(false);
const [fitBoundsTrigger, setFitBoundsTrigger] = useState(0);

  // 내 위치 및 주변 학원 검색
const [userLocation, setUserLocation] = useState(null);
const [isNearbySearchActive, setIsNearbySearchActive] = useState(false);
  
  // 주변 검색 반경 (km)
const [nearbyRadius, setNearbyRadius] = useState(5);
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
const [adminEntity, setAdminEntity] = useState("academy");
const [editingEvent, setEditingEvent] = useState(null);
const [deletingEventId, setDeletingEventId] = useState(null);

  // 관리자 인증 상태
const [adminToken, setAdminToken] = useState(null);
const [adminAuthChecked, setAdminAuthChecked] = useState(false);

  // 삭제 상태
const [deletingId, setDeletingId] = useState(null);
const [deleteError, setDeleteError] = useState("");


useEffect(() => {
  const fetchLastUpdated = async () => {
    try {
      const response = await fetch(`${API_URL}/last-updated`);

      if (!response.ok) {
        throw new Error("날짜 조회 실패");
      }

      const data = await response.json();

      if (data.last_updated_at) {
        const formattedDate = new Date(
          data.last_updated_at
        ).toLocaleDateString("ko-KR", {
          timeZone: "Asia/Seoul",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        });

        setLastUpdated(formattedDate.replace(/\. /g, ".").replace(/\.$/, ""));
      } else {
        setLastUpdated("기록 없음");
      }
    } catch (error) {
      console.error("마지막 변경 날짜 조회 오류:", error);
      setLastUpdated("");
    }
  };

  fetchLastUpdated();
}, [refreshKey]);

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

  // 행사 데이터 가져오기
useEffect(() => {
  const fetchEvents = async () => {
    try {
      setEventLoading(true);
      setEventError("");

      const response = await fetch(`${API_URL}/events`);

      if (!response.ok) {
        throw new Error("행사 데이터를 불러오지 못했습니다.");
      }

      const data = await response.json();
      setEvents(data);
    } catch (err) {
      console.error("행사 데이터 조회 오류:", err);
      setEventError(err.message || "서버 연결에 실패했습니다.");
    } finally {
      setEventLoading(false);
    }
  };

  fetchEvents();
}, [refreshKey]);

// 관리자 행사 데이터 가져오기 (종료된 행사 포함)
useEffect(() => {
  if (
    !isAdminMode ||
    !adminToken ||
    adminEntity !== "event"
  ) {
    return;
  }

  const fetchAdminEvents = async () => {
    try {
      setAdminEventLoading(true);
      setAdminEventError("");

      const response = await fetch(`${API_URL}/admin/events`, {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      if (!response.ok) {
        throw new Error("관리자 행사 데이터를 불러오지 못했습니다.");
      }

      const data = await response.json();
      setAdminEvents(data);
    } catch (err) {
      console.error("관리자 행사 조회 오류:", err);
      setAdminEventError(
        err.message || "서버 연결에 실패했습니다."
      );
    } finally {
      setAdminEventLoading(false);
    }
  };

  fetchAdminEvents();
}, [isAdminMode, adminToken, adminEntity, refreshKey]);

// 관리자 단기 클래스 데이터 가져오기
useEffect(() => {
  if (
    !isAdminMode ||
    !adminToken ||
    adminEntity !== "short-term"
  ) {
    return;
  }

  const fetchAdminShortTermClasses = async () => {
    try {
      setAdminShortTermLoading(true);
      setAdminShortTermError("");

      const response = await fetch(
        `${API_URL}/admin/short-term-classes`,
        {
          headers: {
            Authorization: `Bearer ${adminToken}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(
          "관리자 단기 클래스 데이터를 불러오지 못했습니다."
        );
      }

      const data = await response.json();
      setAdminShortTermClasses(data);
    } catch (err) {
      console.error("관리자 단기 클래스 조회 오류:", err);
      setAdminShortTermError(
        err.message || "서버 연결에 실패했습니다."
      );
    } finally {
      setAdminShortTermLoading(false);
    }
  };

  fetchAdminShortTermClasses();
}, [
  isAdminMode,
  adminToken,
  adminEntity,
  refreshKey,
]);

// 단기 클래스 데이터 가져오기
useEffect(() => {
  const fetchShortTermClasses = async () => {
    try {
      const response = await fetch(`${API_URL}/short-term-classes`);

      if (!response.ok) {
        throw new Error("단기 클래스 데이터를 불러오지 못했습니다.");
      }

      const data = await response.json();
      setShortTermClasses(data);
    } catch (err) {
      console.error("단기 클래스 데이터 조회 오류:", err);
    }
  };

  fetchShortTermClasses();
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

// 내 주변 학원 검색일 때만 적용
if (isNearbySearchActive) {
  result = result.filter(
    (academy) => academy.distance <= nearbyRadius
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
    nearbyRadius,
    isNearbySearchActive, // 추가
    userLocation,
  ]);



// 단기 클래스 검색 및 필터링
const visibleShortTermClasses = useMemo(() => {
  let result = shortTermClasses;

  // 키워드 검색: 제목, 주소, 장르
  const searchText = keyword.trim().toLowerCase();

  if (searchText) {
    result = result.filter((item) => {
      const itemGenres = Array.isArray(item.genres)
        ? item.genres
        : item.genre
          ? [item.genre]
          : [];

      return (
        item.title?.toLowerCase().includes(searchText) ||
        item.address?.toLowerCase().includes(searchText) ||
        itemGenres.some((genre) =>
          genre.toLowerCase().includes(searchText)
        )
      );
    });
  }

  // 내 주변 검색
  if (userLocation && isNearbySearchActive) {
    result = result.filter((item) => {
      if (item.latitude == null || item.longitude == null) {
        return false;
      }

      const distance = getDistance(
        userLocation.latitude,
        userLocation.longitude,
        Number(item.latitude),
        Number(item.longitude)
      );

      return distance <= nearbyRadius;
    });
  }

  // 지도 영역 검색
  if (isAreaSearchActive && mapBounds) {
    result = result.filter((item) => {
      if (item.latitude == null || item.longitude == null) {
        return false;
      }

      const latitude = Number(item.latitude);
      const longitude = Number(item.longitude);

      return (
        latitude >= mapBounds.south &&
        latitude <= mapBounds.north &&
        longitude >= mapBounds.west &&
        longitude <= mapBounds.east
      );
    });
  }

  // 장르 필터: 복수 장르 중 하나라도 일치하면 표시
  if (selectedGenre) {
    result = result.filter((item) => {
      const itemGenres = Array.isArray(item.genres)
        ? item.genres
        : item.genre
          ? [item.genre]
          : [];

      return itemGenres.includes(selectedGenre);
    });
  }

  return result;
}, [
  shortTermClasses,
  keyword,
  userLocation,
  isNearbySearchActive,
  nearbyRadius,
  isAreaSearchActive,
  mapBounds,
  selectedGenre,
]);

const sortedShortTermClasses = useMemo(() => {
  const items = [...visibleShortTermClasses];

  switch (shortTermSortOrder) {
    case "date-asc":
      return items.sort((a, b) =>
        a.start_date.localeCompare(b.start_date)
      );

    case "date-desc":
      return items.sort((a, b) =>
        b.start_date.localeCompare(a.start_date)
      );

    case "name-asc":
      return items.sort((a, b) =>
        a.title.localeCompare(b.title, "ko")
      );

    case "name-desc":
      return items.sort((a, b) =>
        b.title.localeCompare(a.title, "ko")
      );

    default:
      return items;
  }
}, [visibleShortTermClasses, shortTermSortOrder]);

// 행사 검색 및 필터링 + 정렬
const visibleEvents = useMemo(() => {
  let result = events.filter((event) => {
    const searchText = eventKeyword.trim().toLowerCase();

    const matchesKeyword =
      !searchText ||
      event.title?.toLowerCase().includes(searchText) ||
      event.address?.toLowerCase().includes(searchText) ||
      event.genre?.toLowerCase().includes(searchText);

    const matchesCategory =
      !eventCategory || event.category === eventCategory;

    const matchesGenre =
      !eventGenre || event.genre === eventGenre;

    return matchesKeyword && matchesCategory && matchesGenre;
  });

  // 현재 지도 영역 내 행사만 표시
  if (isEventAreaSearchActive && mapBounds) {
    result = result.filter((event) => {
      const latitude = Number(event.latitude);
      const longitude = Number(event.longitude);

      return (
        latitude >= mapBounds.south &&
        latitude <= mapBounds.north &&
        longitude >= mapBounds.west &&
        longitude <= mapBounds.east
      );
    });
  }

  // 거리 계산
  if (
    userLocation &&
    (isEventNearbySearchActive || eventSortOrder === "distance")
  ) {
    result = result.map((event) => {
      const latitude = Number(event.latitude);
      const longitude = Number(event.longitude);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
      ) {
        return { ...event, distance: Infinity };
      }

      return {
        ...event,
        distance: getDistance(
          userLocation.latitude,
          userLocation.longitude,
          latitude,
          longitude
        ),
      };
    });
  }

  // 내 주변 행사 검색일 때만 제한
  if (isEventNearbySearchActive) {
  result = result.filter(
    (event) => event.distance <= nearbyRadius
  );
}

  // 정렬
  return [...result].sort((a, b) => {
    // 거리순
    if (eventSortOrder === "distance") {
      return (a.distance ?? Infinity) - (b.distance ?? Infinity);
    }

    // 이름순
    if (eventSortOrder === "name-asc") {
      return (a.title || "").localeCompare(b.title || "", "ko");
    }

    // 이름 역순
    if (eventSortOrder === "name-desc") {
      return (b.title || "").localeCompare(a.title || "", "ko");
    }

    // 날짜와 시작 시간
    const dateA = `${a.event_date || ""} ${a.start_time || ""}`;
    const dateB = `${b.event_date || ""} ${b.start_time || ""}`;

    // 날짜 늦은순
    if (eventSortOrder === "date-desc") {
      return dateB.localeCompare(dateA);
    }

    // 날짜 빠른순 (기본값)
    return dateA.localeCompare(dateB);
  });
}, [
  events,
  eventKeyword,
  eventCategory,
  eventGenre,
  isEventAreaSearchActive,
  nearbyRadius,
  isEventNearbySearchActive,
  mapBounds,
  userLocation,
  eventSortOrder,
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
  setSelectedClassDay("");
  setMobilePanelState("detail");
}, []);

  // 행사 선택
const handleSelectEvent = useCallback((event) => {
  setSelectedEvent(event);
  setMobilePanelState("detail");
}, []);

// 단기 클래스 선택
const handleSelectShortTermClass = useCallback((shortTermClass) => {
  setSelectedAcademy(null);
  setSelectedEvent(null);
  setSelectedShortTermClass(shortTermClass);
  setMobilePanelState("detail");
  setDetailPanelHeight(38);
}, []);

// 행사 선택 해제
const handleCloseEventDetail = () => {
  setSelectedEvent(null);
  setMobilePanelState("preview");
};

// 현재 지도 영역에서 행사 검색
const handleSearchEventsThisArea = () => {
  if (!mapBounds) return;

  // 현재 지도 영역 내 행사만 검색
  setIsEventAreaSearchActive(true);
  setIsEventNearbySearchActive(false);

  // 선택된 행사 초기화
  setSelectedEvent(null);

  // 모바일 상세 검색 조건 패널 닫기
  setIsMobileFilterOpen(false);

  // 모바일 화면을 행사 목록으로 전환
  setMobilePanelState("expanded");

  // 지도 범위 재조정 트리거
  setFitBoundsTrigger((prev) => prev + 1);
};

// 내 주변 행사 검색
const handleSearchEventsNearby = () => {
  if (!navigator.geolocation) {
    setLocationError("이 브라우저에서는 위치 정보를 사용할 수 없습니다.");
    return;
  }

  setEventNearbyLoading(true);
  setLocationError("");

  navigator.geolocation.getCurrentPosition(
    (position) => {
      setUserLocation({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      setIsEventNearbySearchActive(true);
      setIsEventAreaSearchActive(false);
      setSelectedEvent(null);
      setFitBoundsTrigger((prev) => prev + 1);
      setEventNearbyLoading(false);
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
      setEventNearbyLoading(false);
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    }
  );
};

// 행사 검색 초기화
const handleResetEventSearch = () => {
  setEventKeyword("");
  setEventCategory("");
  setEventGenre("");
  setEventSortOrder("date-asc");
  setIsEventAreaSearchActive(false);
  setIsEventNearbySearchActive(false);
  setSelectedEvent(null);
  setLocationError("");
  setFitBoundsTrigger((prev) => prev + 1);
};

// 전체 지역 보기
const handleShowAllEvents = () => {
  // 지역 검색 조건 초기화
  setIsEventAreaSearchActive(false);
  setIsEventNearbySearchActive(false);

  // 행사 검색 필터 초기화
  setEventKeyword("");
  setEventCategory("");
  setEventGenre("");

  // 정렬 조건 초기화
  setEventSortOrder("date-asc");

  // 사용자 위치 및 선택 행사 초기화
  setUserLocation(null);
  setSelectedEvent(null);

  // 지도 전체 행사 표시 트리거
  setFitBoundsTrigger((prev) => prev + 1);
};

// 지도 모드 변경
const handleChangeMapMode = (nextMode) => {
  if (nextMode === mapMode) return;

  setMapMode(nextMode);
  setSelectedAcademy(null);
  setSelectedEvent(null);
  setSelectedShortTermClass(null);
  setMobilePanelState("preview");
  setIsMobileFilterOpen(false);
};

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

// 행사 정렬 기준 변경
const handleEventSortChange = (event) => {
  const nextSortOrder = event.target.value;

  // 거리순이 아니면 바로 정렬
  if (nextSortOrder !== "distance") {
    setEventSortOrder(nextSortOrder);
    return;
  }

  // 이미 위치 정보가 있으면 바로 적용
  if (userLocation) {
    setEventSortOrder("distance");
    return;
  }

  // 현재 위치 정보 요청
  if (!navigator.geolocation) {
    setLocationError("이 브라우저에서는 위치 정보를 사용할 수 없습니다.");
    return;
  }

  setEventSortLoading(true);
  setLocationError("");

  navigator.geolocation.getCurrentPosition(
    (position) => {
      setUserLocation({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      setEventSortOrder("distance");
      setEventSortLoading(false);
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
      setEventSortLoading(false);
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

  const handleSearchThisArea = () => {
  if (!mapBounds) return;

  setIsAreaSearchActive(true);
  setSelectedAcademy(null);

  // 모바일 상세 검색 조건 패널 닫기
  setIsMobileFilterOpen(false);

  // 모바일 화면을 학원 목록으로 전환
  setMobilePanelState("expanded");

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
     setAdminEntity("academy");
    setEditingAcademy(null);
    setEditingShortTermClass(null);
    setEditingEvent(null);
    setSelectedAcademy(null);
    setDeleteError("");
  };

  // 관리자 로그인 성공
  const handleAdminLoginSuccess = (token) => {
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token);

  setAdminToken(token);
  setIsAdminMode(true);
  setAdminTab("register");
  setAdminEntity("academy");
  setEditingAcademy(null);
  setEditingShortTermClass(null);
  setEditingEvent(null);
  setDeleteError("");
};

  // 관리자 로그아웃
  const handleAdminLogout = () => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);

    setAdminToken(null);
    setEditingAcademy(null);
    setEditingShortTermClass(null);
    setIsAdminMode(false);
    setDeleteError("");
    setAdminTab("register");
  };

  // 관리자 화면 닫기
  const handleCloseAdmin = () => {
    setIsAdminMode(false);
    setEditingAcademy(null);
    setEditingShortTermClass(null);
    setDeleteError("");
  };

  // 등록 또는 수정 성공
  const handleAdminSuccess = () => {
  setEditingAcademy(null);
  setEditingShortTermClass(null);
  setEditingEvent(null);
  setAdminTab("manage");
  setDeleteError("");
  setRefreshKey((prev) => prev + 1);
};

  // 학원/행사 관리자 종류 변경
const handleChangeAdminEntity = (entity) => {
  setAdminEntity(entity);
  setAdminTab("register");
  setEditingAcademy(null);
  setEditingShortTermClass(null);
  setEditingEvent(null);
  setDeleteError("");
};

// 행사 수정 시작
const handleEditEvent = (event) => {
  setEditingEvent(event);
  setDeleteError("");
};

// 단기 클래스 수정 시작
const handleEditShortTermClass = (item) => {
  setEditingShortTermClass(item);
  setAdminShortTermError("");
};

// 단기 클래스 수정 취소
const handleCancelShortTermClassEdit = () => {
  setEditingShortTermClass(null);
};

// 단기 클래스 삭제
const handleDeleteShortTermClass = async (item) => {
  const confirmed = window.confirm(
    `"${item.title}" 단기 클래스를 삭제할까요?`
  );

  if (!confirmed) return;

  try {
    setAdminShortTermError("");

    const response = await fetch(
      `${API_URL}/short-term-classes/${item.id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "단기 클래스 삭제에 실패했습니다."
      );
    }

    setEditingShortTermClass(null);
    setRefreshKey((prev) => prev + 1);
  } catch (error) {
    console.error("단기 클래스 삭제 오류:", error);
    setAdminShortTermError(
      error.message || "단기 클래스 삭제에 실패했습니다."
    );
  }
};

// 행사 삭제
const handleDeleteEvent = async (event) => {
  const confirmed = window.confirm(
    `"${event.title}" 행사를 삭제할까요?`
  );

  if (!confirmed) return;

  try {
    setDeletingEventId(event.id);
    setDeleteError("");

    const response = await fetch(
      `${API_URL}/events/${event.id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "행사 삭제에 실패했습니다."
      );
    }

    if (selectedEvent?.id === event.id) {
      setSelectedEvent(null);
    }

    setEditingEvent(null);
    setRefreshKey((prev) => prev + 1);
  } catch (error) {
    console.error("행사 삭제 오류:", error);
    setDeleteError(error.message || "행사 삭제에 실패했습니다.");
  } finally {
    setDeletingEventId(null);
  }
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
  setEditingShortTermClass(null);
  setEditingEvent(null);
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
    <div
      className={`app-layout mobile-panel-${mobilePanelState} ${
        isAdminMode ? "admin-mode" : ""
      }`}
      style={{
        "--mobile-panel-height": `${
          selectedAcademy || selectedEvent
            ? detailPanelHeight
            : listPanelHeight
        }dvh`,
      }}
    >
            {/* 왼쪽: 검색 및 학원 목록 */}
            <aside
        className={`sidebar ${
          selectedAcademy || selectedEvent || selectedShortTermClass
            ? "detail-open"
            : ""
        } ${isMobileFilterOpen ? "filter-open" : ""}`}
        style={{
          width: `${sidebarWidth}%`,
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
        </button>
      </div>      
        <div className="sidebar-content">
  <header className="sidebar-header">
    <div className="sidebar-header-top">
      <div className="header-title-area">
        <div className="header-title-row">
          <div className="logo">DANCE MAP</div>
          <p className="header-subtitle">Find Your Dance Life</p>
        </div>
        <span className="data-update-date">
          {lastUpdated
            ? `DATA UPDATED · ${lastUpdated}`
            : "DATA UPDATED"}
        </span>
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
                            
                {/* 학원 / 행사 선택 */}
                <div className="admin-tabs">
                  <button
                    className={`admin-tab ${
                      adminEntity === "academy" ? "active" : ""
                    }`}
                    onClick={() => handleChangeAdminEntity("academy")}
                  >
                    학원 관리
                  </button>

                  <button
                    className={`admin-tab ${
                      adminEntity === "event" ? "active" : ""
                    }`}
                    onClick={() => handleChangeAdminEntity("event")}
                  >
                    행사 관리
                  </button>

                  <button
                    className={`admin-tab ${
                      adminEntity === "short-term" ? "active" : ""
                    }`}
                    onClick={() => handleChangeAdminEntity("short-term")}
                  >
                    단기 클래스 관리
                  </button>
                </div>

                {/* 등록 / 관리 탭 */}
                <div className="admin-tabs">
                  <button
                    className={`admin-tab ${
                      adminTab === "register" ? "active" : ""
                    }`}
                    onClick={() => handleChangeAdminTab("register")}
                  >
                    {adminEntity === "academy"
                      ? "학원 등록"
                      : adminEntity === "event"
                        ? "행사 등록"
                        : "단기 클래스 등록"}
                  </button>

                  <button
                    className={`admin-tab ${
                      adminTab === "manage" ? "active" : ""
                    }`}
                    onClick={() => handleChangeAdminTab("manage")}
                  >
                    {adminEntity === "academy"
                      ? "학원 목록"
                      : adminEntity === "event"
                        ? "행사 목록"
                        : "단기 클래스 목록"}

                    <span>
                      {adminEntity === "academy"
                        ? academies.length
                        : adminEntity === "event"
                          ? adminEvents.length
                          : adminShortTermClasses.length}
                    </span>
                  </button>
                </div>

                {/* 행사 관리자 */}
                {adminEntity === "event" ? (
                  adminTab === "register" || editingEvent ? (
                    <EventAdminPanel
                      key={
                        editingEvent
                          ? `edit-event-${editingEvent.id}`
                          : "create-event"
                      }
                      mode={editingEvent ? "edit" : "create"}
                      initialEvent={editingEvent}
                      adminToken={adminToken}
                      onSuccess={handleAdminSuccess}
                      onCancel={() => {
                        setEditingEvent(null);
                        setAdminTab("manage");
                      }}
                    />
                  ) : (
                    <section className="academy-management">
                      <div className="management-heading">
                        <div>
                          <h2>등록된 행사</h2>
                          <p>배틀, 공연 및 기타 정보를 수정하거나 삭제할 수 있습니다.</p>
                        </div>
                        <span className="management-count">
                          {adminEvents.length}개
                        </span>
                      </div>

                      {deleteError && (
                        <div className="admin-error">{deleteError}</div>
                      )}

                      {adminEventLoading ? (
                        <div className="empty-message">
                          행사 정보를 불러오는 중입니다.
                        </div>
                      ) : adminEventError ? (
                        <div className="error-message">
                          {adminEventError}
                          <button
                            onClick={() => setRefreshKey((prev) => prev + 1)}
                          >
                            다시 시도
                          </button>
                        </div>
                      ) : adminEvents.length === 0 ? (
                        <div className="empty-message">
                          아직 등록된 행사가 없습니다.
                        </div>
                      ) : (
                        <div className="management-list">
                          {adminEvents.map((event) => (
                            <article
                              className="management-card"
                              key={event.id}
                            >
                              <div className="management-card-info">
                                <h3>{event.title}</h3>
                                <p>{event.address}</p>
                                <p>
                                  {{
                                    BATTLE: "배틀",
                                    PERFORMANCE: "공연",
                                    ETC: "기타",
                                  }[event.category] || event.category}
                                  {" · "}
                                  {formatGenre(event.genre)}
                                </p>
                                <p>
                                  {event.event_date}
                                  {event.start_time
                                    ? ` · ${event.start_time.slice(0, 5)}`
                                    : ""}
                                </p>
                              </div>

                              <div className="management-actions">
                                <button
                                  className="management-edit-button"
                                  onClick={() => handleEditEvent(event)}
                                  disabled={deletingEventId === event.id}
                                >
                                  수정
                                </button>

                                <button
                                  className="management-delete-button"
                                  onClick={() => handleDeleteEvent(event)}
                                  disabled={deletingEventId === event.id}
                                >
                                  {deletingEventId === event.id
                                    ? "삭제 중..."
                                    : "삭제"}
                                </button>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </section>
                  )
                ) : adminEntity === "short-term" ? (
                  adminTab === "register" || editingShortTermClass ? (
                    <ShortTermClassAdminPanel
                      key={
                        editingShortTermClass
                          ? `edit-short-term-${editingShortTermClass.id}`
                          : "create-short-term"
                      }
                      mode={editingShortTermClass ? "edit" : "create"}
                      initialClass={editingShortTermClass}
                      adminToken={adminToken}
                      onSuccess={handleAdminSuccess}
                      onCancel={() => {
                        setEditingShortTermClass(null);
                        setAdminTab("manage");
                      }}
                    />
                  ) : (
                    <section className="academy-management">
                      <div className="management-heading">
                        <div>
                          <h2>등록된 단기 클래스</h2>
                          <p>단기 클래스 정보를 수정하거나 삭제할 수 있습니다.</p>
                        </div>
                        <span className="management-count">
                          {adminShortTermClasses.length}개
                        </span>
                      </div>

                      {adminShortTermError && (
                        <div className="admin-error">
                          {adminShortTermError}
                        </div>
                      )}

                      {adminShortTermLoading ? (
                        <div className="empty-message">
                          단기 클래스 정보를 불러오는 중입니다.
                        </div>
                      ) : adminShortTermClasses.length === 0 ? (
                        <div className="empty-message">
                          아직 등록된 단기 클래스가 없습니다.
                        </div>
                      ) : (
                        <div className="management-list">
                          {adminShortTermClasses.map((item) => (
                            <article
                              className="management-card"
                              key={item.id}
                            >
                              <div className="management-card-info">
                                <h3>{item.title}</h3>

                                <div className="management-tags">
                                  {(item.genres || (item.genre ? [item.genre] : [])).map((genre) => (
                                    <span key={genre}>
                                      {formatGenre(genre)}
                                    </span>
                                  ))}
                                </div>

                                {item.address && (
                                  <p>{item.address}</p>
                                )}

                                <p>
                                  {item.start_date} ~ {item.end_date}
                                </p>

                                {(item.start_time || item.end_time) && (
                                  <p>
                                    {item.start_time
                                      ? item.start_time.slice(0, 5)
                                      : ""}
                                    {item.start_time && item.end_time
                                      ? " ~ "
                                      : ""}
                                    {item.end_time
                                      ? item.end_time.slice(0, 5)
                                      : ""}
                                  </p>
                                )}
                              </div>

                              <div className="management-actions">
                                <button
                                  className="management-edit-button"
                                  onClick={() => handleEditShortTermClass(item)}
                                >
                                  수정
                                </button>

                                <button
                                  className="management-delete-button"
                                  onClick={() => handleDeleteShortTermClass(item)}
                                >
                                  삭제
                                </button>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </section>
                  )
                ) : (
                  /* 학원 관리자 */
                  adminTab === "register" || editingAcademy ? (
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
                          <p>학원 정보를 수정하거나 삭제할 수 있습니다.</p>
                        </div>
                        <span className="management-count">
                          {academies.length}개
                        </span>
                      </div>

                      {deleteError && (
                        <div className="admin-error">{deleteError}</div>
                      )}

                      {loading ? (
                        <div className="empty-message">
                          학원 정보를 불러오는 중입니다.
                        </div>
                      ) : error ? (
                        <div className="error-message">
                          {error}
                          <button
                            onClick={() => setRefreshKey((prev) => prev + 1)}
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
                                  <p>전화번호: {academy.phone}</p>
                                )}

                                <div className="management-tags">
                                  {[
                                    ...new Set(
                                      (academy.classes || []).map(
                                        (item) => item.genre
                                      )
                                    ),
                                  ].map((genre) => (
                                    <span key={genre}>
                                      {formatGenre(genre)}
                                    </span>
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
                                  onClick={() => handleEditAcademy(academy)}
                                  disabled={deletingId === academy.id}
                                >
                                  수정
                                </button>

                                <button
                                  className="management-delete-button"
                                  onClick={() => handleDeleteAcademy(academy)}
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
                  )
                )}
  
              </div>
            )
          ) : mapMode === "academy" ? (
            <>
              {/* 검색 영역 */}
              <section className="search-section">
                <h2>{academyContentType === "short-term"
                      ? "단기 클래스 찾기"
                      : "댄스 학원 찾기"}</h2>

                <input
                  className="search-input"
                  type="text"
                  placeholder={
                    academyContentType === "short-term"
                      ? "단기 클래스 또는 주소 검색 검색"
                      : "학원명 또는 주소 검색"
                  }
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
                {academyContentType !== "short-term" && (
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
                )}
              </section>

              {/* 학원 목록 */}
                <section className="academy-section">
                  <div className="detail-class-day-filter">
                    <button
                      type="button"
                      className={academyContentType === "academy" ? "active" : ""}
                      onClick={() => {
                        setAcademyContentType("academy");
                        setSelectedShortTermClass(null);
                      }}
                    >
                      학원
                    </button>

                    <button
                      type="button"
                      className={academyContentType === "short-term" ? "active" : ""}
                      onClick={() => {
                        setAcademyContentType("short-term");
                        setSelectedAcademy(null);
                      }}
                    >
                      단기 클래스
                    </button>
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
                        ? `내 주변 ${academyContentType === "short-term" ? "단기 클래스" : "학원"} 검색 중`
                        : isAreaSearchActive
                        ? `현재 지도 영역 ${academyContentType === "short-term" ? "단기 클래스" : "학원"} 검색 중`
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

                {academyContentType === "academy" ? (
                  <>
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

                    {loading ? (
                      <div className="empty-message">
                        학원 정보를 불러오는 중입니다.
                      </div>
                    ) : error ? (
                      <div className="error-message">
                        {error}
                        <button onClick={() => setRefreshKey((prev) => prev + 1)}>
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
                              selectedAcademy?.id === academy.id ? "selected" : ""
                            }`}
                            onClick={() => handleSelectAcademy(academy)}
                          >
                            <div className="academy-card-header">
                              <h4>{academy.name}</h4>
                            </div>

                            <p className="academy-address">{academy.address}</p>

                            <div className="academy-genres">
                              {(() => {
                                const genreCounts = {};

                                (academy.classes || []).forEach((danceClass) => {
                                  const genre = danceClass.genre;
                                  if (!genre) return;
                                  genreCounts[genre] = (genreCounts[genre] || 0) + 1;
                                });

                                const sortedGenres = Object.entries(genreCounts)
                                  .sort((a, b) => b[1] - a[1])
                                  .map(([genre]) => genre);

                                return (
                                  <>
                                    {sortedGenres.slice(0, 4).map((genre) => (
                                      <span
                                        key={`${academy.id}-${genre}`}
                                        className="genre-tag"
                                      >
                                        {formatGenre(genre)}
                                      </span>
                                    ))}

                                    {sortedGenres.length > 4 && (
                                      <span className="genre-more">
                                        +{sortedGenres.length - 4}
                                      </span>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="section-heading academy-list-heading">
                      <div className="academy-list-title">
                        <h3>단기 클래스 목록</h3>
                        <span className="academy-count">
                          {visibleShortTermClasses.length}개
                        </span>
                      </div>

                      <select
                        className="sort-select"
                        aria-label="단기 클래스 정렬 기준"
                        value={shortTermSortOrder}
                        onChange={(e) => setShortTermSortOrder(e.target.value)}
                      >
                        <option value="default">기본순</option>
                        <option value="date-asc">시작일 빠른순</option>
                        <option value="date-desc">시작일 늦은순</option>
                        <option value="name-asc">이름순</option>
                        <option value="name-desc">이름 역순</option>
                      </select>
                    </div>
                    {visibleShortTermClasses.length === 0 ? (
                      <div className="empty-message">
                        등록된 단기 클래스가 없습니다.
                      </div>
                    ) : (
                      <div className="academy-list short-term-class-list">
                        {sortedShortTermClasses.map((item) => (
                          <button
                            key={item.id}
                            className={`academy-card ${
                              selectedShortTermClass?.id === item.id ? "selected" : ""
                            }`}
                            onClick={() => handleSelectShortTermClass(item)}
                          >
                            <div className="academy-card-header">
                              <h4>{item.title}</h4>
                            </div>

                            {item.address && (
                              <p className="academy-address">{item.address}</p>
                            )}

                            <div className="academy-genres">
                              {(item.genres || (item.genre ? [item.genre] : []))
                                .slice(0, 4)
                                .map((genre) => (
                                  <span
                                    key={`${item.id}-${genre}`}
                                    className="genre-tag"
                                  >
                                    {formatGenre(genre)}
                                  </span>
                                ))}

                              {(item.genres || (item.genre ? [item.genre] : [])).length > 4 && (
                                <span className="genre-tag more">
                                  +{(item.genres || (item.genre ? [item.genre] : [])).length - 4}
                                </span>
                              )}
                            </div>

                            <p className="short-term-address">
                          {item.start_date + " ~ " + item.end_date}
                          </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>
            </>
          ) : (
            <>
              {/* 행사 검색 */}
              <section className="search-section">
                <h2>행사 찾기</h2>

                <input
                  className="search-input"
                  type="text"
                  placeholder="행사명, 장르 또는 장소 검색"
                  value={eventKeyword}
                  onChange={(event) =>
                    setEventKeyword(event.target.value)
                  }
                />
              </section>

              {/* 행사 필터 */}
              <section className="filter-section">
                <div className="section-heading">
                  <h3>검색 조건</h3>
                  <button
                    className="reset-button"
                    onClick={handleResetEventSearch}
                  >
                    초기화
                  </button>
                </div>

                <div className="filter-group">
                  <label htmlFor="event-category-filter">
                    행사 유형
                  </label>
                  <select
                    id="event-category-filter"
                    value={eventCategory}
                    onChange={(event) =>
                      setEventCategory(event.target.value)
                    }
                  >
                    <option value="">전체 유형</option>
                    <option value="BATTLE">BATTLE</option>
                    <option value="PERFORMANCE">PERFORMANCE</option>
                    <option value="ETC">ETC.</option>
                  </select>
                </div>

                <div className="filter-group">
                  <label htmlFor="event-genre-filter">장르</label>
                  <select
                    id="event-genre-filter"
                    value={eventGenre}
                    onChange={(event) =>
                      setEventGenre(event.target.value)
                    }
                  >
                    <option value="">전체 장르</option>
                    {genres.map((genre) => (
                      <option key={genre.id} value={genre.name}>
                        {formatGenre(genre.name)}
                      </option>
                    ))}
                  </select>
                </div>
              </section>

              {/* 행사 목록 */}
              <section className="academy-section">
                <div className="section-heading academy-list-heading">
                  <div className="academy-list-title">
                    <h3>행사 목록</h3>
                    <span className="academy-count">
                      {visibleEvents.length}개
                    </span>
                  </div>
                </div>

                <div className="event-list-toolbar">
                  {/* 왼쪽: 행사 유형 필터 */}
                  <div className="detail-class-day-filter">
                    {[
                      { value: "", label: "전체" },
                      { value: "BATTLE", label: "BATTLE" },
                      { value: "PERFORMANCE", label: "PERFORMANCE" },
                      { value: "ETC", label: "ETC." },
                    ].map((category) => (
                      <button
                        key={category.value || "ALL"}
                        type="button"
                        className={
                          eventCategory === category.value ? "active" : ""
                        }
                        onClick={() => setEventCategory(category.value)}
                      >
                        {category.label}
                      </button>
                    ))}
                  </div>

                  {/* 오른쪽: 정렬 기준 */}
                  <select
                    className="sort-select"
                    aria-label="행사 정렬 기준"
                    value={eventSortOrder}
                    onChange={handleEventSortChange}
                    disabled={eventSortLoading}
                  >
                    <option value="date-asc">날짜 빠른순</option>
                    <option value="date-desc">날짜 늦은순</option>
                    <option value="distance">거리순</option>
                    <option value="name-asc">이름순</option>
                    <option value="name-desc">이름 역순</option>
                  </select>
                </div>
                {(
                  isEventAreaSearchActive ||
                  isEventNearbySearchActive ||
                  eventKeyword.trim() !== "" ||
                  eventCategory !== "" ||
                  eventGenre !== ""
                ) && (
                  <div className="area-search-status">
                    <span>
                      {isEventNearbySearchActive
                        ? "내 주변 행사 검색 중"
                        : isEventAreaSearchActive
                        ? "현재 지도 영역 검색 중"
                        : "검색 조건 적용 중"}
                    </span>

                    <button
                      type="button"
                      onClick={handleShowAllEvents}
                    >
                      전체 지역 보기
                    </button>
                  </div>
                )}

                {eventLoading ? (
                  <div className="empty-message">
                    행사 정보를 불러오는 중입니다.
                  </div>
                ) : eventError ? (
                  <div className="error-message">
                    {eventError}
                    <button
                      onClick={() =>
                        setRefreshKey((prev) => prev + 1)
                      }
                    >
                      다시 시도
                    </button>
                  </div>
                ) : visibleEvents.length === 0 ? (
                  <div className="empty-message">
                    검색 조건에 맞는 행사가 없습니다.
                  </div>
                ) : (
                  <div className="academy-list">
                    {visibleEvents.map((event) => (
                      <button
                        key={event.id}
                        className={`academy-card ${
                          selectedEvent?.id === event.id
                            ? "selected"
                            : ""
                        }`}
                        onClick={() => handleSelectEvent(event)}
                      >
                        <div className="academy-card-header">
                          <h4>{event.title}</h4>
                        </div>

                        <p className="academy-address">
                          {event.address}
                        </p>

                       <div className="academy-genres event-genres">
                        <span className="genre-tag">
                          {event.category === "ETC" ? "ETC." : event.category}
                        </span>

                        <span className="genre-tag">
                          {formatGenre(event.genre)}
                        </span>
                      </div>

                        <p className="academy-address">
                          {event.event_date}
                          {event.start_time
                            ? ` · ${event.start_time.slice(0, 5)}`
                            : ""}
                        </p>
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
            selectedAcademy || selectedEvent || selectedShortTermClass
              ? "visible"
              : ""
          } ${isMobileFilterOpen ? "filter-open" : ""}`}
          style={{
            left: `calc(${sidebarWidth}% + 7px)`,
            "--mobile-panel-height": `${detailPanelHeight}dvh`,
          }}
        >
          {selectedAcademy && mapMode === "academy" && (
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
                    <>
                      <div className="detail-class-day-filter">
                        {[
                          { value: "", label: "전체" },
                          { value: "0", label: "일" },
                          { value: "1", label: "월" },
                          { value: "2", label: "화" },
                          { value: "3", label: "수" },
                          { value: "4", label: "목" },
                          { value: "5", label: "금" },
                          { value: "6", label: "토" },
                        ].map((day) => (
                          <button
                            key={day.value}
                            type="button"
                            className={
                              selectedClassDay === day.value ? "active" : ""
                            }
                            onClick={() => setSelectedClassDay(day.value)}
                          >
                            {day.label}
                          </button>
                        ))}
                      </div>

                      <div className="detail-class-list">
                        {selectedAcademy.classes
                          .filter((danceClass) =>
                            selectedClassDay === "" ||
                            String(danceClass.day_of_week) === selectedClassDay
                          )
                          .map((danceClass, index) => {
                            const dayLabel =
                              danceClass.day_of_week == null
                                ? "미정"
                                : DAYS.find(
                                    (day) =>
                                      day.value === String(danceClass.day_of_week)
                                  )?.label || "미정";

                            return (
                              <article
                                className="detail-class-card"
                                key={`${selectedAcademy.id}-${danceClass.id || index}`}
                              >
                                <div className="detail-class-card-top">
                                  <div className="detail-class-left">
                                    <strong className="detail-class-genre">
                                      {formatGenre(danceClass.genre)}
                                    </strong>

                                    <div className="detail-class-title-area">
                                      {danceClass.class_name && (
                                        <strong className="detail-class-name">
                                          {danceClass.class_name}
                                        </strong>
                                      )}

                                      {danceClass.teacher_name && (
                                        <span className="detail-class-teacher">
                                          {danceClass.teacher_name}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {danceClass.level && (
                                    <span className="detail-class-level">
                                      {danceClass.level}
                                    </span>
                                  )}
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
                          })}

                        {selectedAcademy.classes.filter(
                          (danceClass) =>
                            selectedClassDay === "" ||
                            String(danceClass.day_of_week) === selectedClassDay
                        ).length === 0 && (
                          <p className="detail-empty">
                            해당 요일에 등록된 수업이 없습니다.
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </section>
            </div>
            </>
          )}
          {selectedEvent && mapMode === "event" && (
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
          {selectedEvent.category === "ETC"
            ? "ETC. INFORMATION"
            : `${selectedEvent.category} INFORMATION`}
        </span>
        <h2>{selectedEvent.title}</h2>
      </div>

      <button
        className="detail-close-button"
        onClick={handleCloseEventDetail}
        aria-label="상세 정보 닫기"
      >
        ×
      </button>
    </div>

    <div className="detail-basic-info">
      <div className="detail-info-row">
        <span>유형</span>
        <p>
          <p>
            {selectedEvent.category === "ETC"
              ? "ETC."
              : selectedEvent.category}
          </p>
        </p>
      </div>

      <div className="detail-info-row">
        <span>장르</span>
        <p>{formatGenre(selectedEvent.genre)}</p>
      </div>

      <div className="detail-info-row">
        <span>장소</span>
        <p>{selectedEvent.address}</p>
      </div>

      <div className="detail-info-row">
        <span>날짜</span>
        <p>{selectedEvent.event_date}</p>
      </div>

      <div className="detail-info-row">
        <span>시간</span>
        <p>
          {selectedEvent.start_time?.slice(0, 5) || "미정"}
          {selectedEvent.end_time
            ? ` ~ ${selectedEvent.end_time.slice(0, 5)}`
            : ""}
        </p>
      </div>

      {selectedEvent.registration_url && (
  <div className="detail-info-row">
    <span>참가 신청</span>
    <a
      href={selectedEvent.registration_url}
      target="_blank"
      rel="noopener noreferrer"
      className="link-text"
      onClick={(e) => e.stopPropagation()}
    >
      참가 신청 페이지 바로가기 ↗
    </a>
  </div>
)}
    </div>

    {selectedEvent.description && (
      <section className="detail-class-section">
        <h3>상세 설명</h3>
        <p className="event-description">
  {selectedEvent.description}
</p>
      </section>
    )}
  </div>
  </>
)}
{selectedShortTermClass && mapMode === "academy" && (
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
            SHORT-TERM CLASS INFORMATION
          </span>
          <h2>{selectedShortTermClass.title}</h2>
        </div>

        <button
          className="detail-close-button"
          onClick={() => {
            setSelectedShortTermClass(null);
            setMobilePanelState("preview");
          }}
          aria-label="상세 정보 닫기"
        >
          ×
        </button>
      </div>

      <div className="detail-basic-info">
        <div className="detail-info-row detail-genre-list">
          <span>장르</span>
          <p>{(selectedShortTermClass.genres || []).map((genre) => (
              <span key={genre} className="genre-tag">
                {formatGenre(genre)}
              </span>
            ))}</p>
        </div>

        {selectedShortTermClass.address && (
          <div className="detail-info-row">
            <span>장소</span>
            <p>{selectedShortTermClass.address}</p>
          </div>
        )}

        <div className="detail-info-row">
          <span>기간</span>
          <p>
            {selectedShortTermClass.start_date}
            {" ~ "}
            {selectedShortTermClass.end_date}
          </p>

          
        </div>

        {(selectedShortTermClass.start_time ||
          selectedShortTermClass.end_time) && (
          <div className="detail-info-row">
            <span>시간</span>
            <p>
              {selectedShortTermClass.start_time
                ? selectedShortTermClass.start_time.slice(0, 5)
                : ""}
              {selectedShortTermClass.start_time &&
              selectedShortTermClass.end_time
                ? " ~ "
                : ""}
              {selectedShortTermClass.end_time
                ? selectedShortTermClass.end_time.slice(0, 5)
                : ""}
            </p>
          </div>
        )}

        {selectedShortTermClass.registration_url && (
          <div className="detail-info-row">
            <span>신청</span>
            <p>
              <a
                href={selectedShortTermClass.registration_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => event.stopPropagation()}
              >
                신청 페이지 바로가기 ↗
              </a>
            </p>
          </div>
        )}
      </div>

      {selectedShortTermClass.description && (
        <section className="detail-class-section">
          <h3>상세 설명</h3>
          <p className="event-description">
            {selectedShortTermClass.description}
          </p>
        </section>
      )}
    </div>
  </>
)}
    </aside>
      )}

      {/* 오른쪽: 지도 영역 */}
      <main className="map-area">

      {/* 지도 모드 전환 */}
      {!isAdminMode && (
        <div className="map-mode-switcher">
          <button
            type="button"
            className={mapMode === "academy" ? "active" : ""}
            onClick={() => handleChangeMapMode("academy")}
          >
            학원 · 단기 클래스
          </button>

          <button
            type="button"
            className={mapMode === "event" ? "active" : ""}
            onClick={() => handleChangeMapMode("event")}
          >
            행사
          </button>
        </div>
      )}
        
{/* 모바일 전용 검색 컨트롤 */}
{!isAdminMode && (
  <div className="mobile-map-search">
    <form
      className="mobile-search-form"
      onSubmit={(event) => {
        event.preventDefault();

        const input = event.currentTarget.querySelector("input");
        input?.blur();

        requestAnimationFrame(() => {
          window.scrollTo(0, 0);
        });
      }}
    >
      {/* DANCE MAP 아이콘 */}
      <img
        src="/dance-map-favicon-large.png"
        alt="DANCE MAP"
        className="mobile-search-logo"
      />

      {/* 검색 입력 */}
      <input
        type="search"
        enterKeyHint="search"
        placeholder={
          mapMode === "academy"
            ? academyContentType === "short-term"
              ? "단기 클래스 또는 주소 검색"
              : "학원명 또는 주소 검색"
            : "행사명, 장르 또는 장소 검색"
        }
        value={mapMode === "academy" ? keyword : eventKeyword}
        onChange={(event) =>
          mapMode === "academy"
            ? setKeyword(event.target.value)
            : setEventKeyword(event.target.value)
        }
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();

            requestAnimationFrame(() => {
              window.scrollTo(0, 0);
            });
          }
        }}
      />

      {/* 상세 검색 필터 버튼 */}
      <button
        type="button"
        className="mobile-filter-icon"
        onClick={() => {
          setMobilePanelState("preview");
          setDetailPanelHeight(37);
          setIsMobileFilterOpen(true);
        }}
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
    </form>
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
              {mapMode === "academy" ? (
                <>
                  <div className="mobile-filter-group">
                    <label htmlFor="mobile-genre-filter">장르</label>
                    <select
                      id="mobile-genre-filter"
                      value={selectedGenre}
                      onChange={(event) =>
                        setSelectedGenre(event.target.value)
                      }
                    >
                      <option value="">전체 장르</option>
                      {genres.map((genre) => (
                        <option key={genre.id} value={genre.name}>
                          {formatGenre(genre.name)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mobile-filter-group">
                    <label htmlFor="mobile-level-filter">난이도</label>
                    <select
                      id="mobile-level-filter"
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

                  <div className="mobile-filter-group">
                    <label htmlFor="mobile-day-filter">수업 요일</label>
                    <select
                      id="mobile-day-filter"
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

                  {academyContentType !== "short-term" && (
                    <div className="mobile-filter-group">
                      <label htmlFor="mobile-price-filter">최대 수강료</label>
                      <div className="mobile-price-input">
                        <input
                          id="mobile-price-filter"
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
                  )}
                </>
              ) : (
                <>
                  <div className="mobile-filter-group">
                    <label htmlFor="mobile-event-category-filter">
                      행사 유형
                    </label>
                    <select
                      id="mobile-event-category-filter"
                      value={eventCategory}
                      onChange={(event) =>
                        setEventCategory(event.target.value)
                      }
                    >
                      <option value="">전체 유형</option>
                      <option value="BATTLE">BATTLE</option>
                      <option value="PERFORMANCE">PERFORMANCE</option>
                      <option value="ETC">ETC.</option>
                    </select>
                  </div>

                  <div className="mobile-filter-group">
                    <label htmlFor="mobile-event-genre-filter">
                      장르
                    </label>
                    <select
                      id="mobile-event-genre-filter"
                      value={eventGenre}
                      onChange={(event) =>
                        setEventGenre(event.target.value)
                      }
                    >
                      <option value="">전체 장르</option>
                      {genres.map((genre) => (
                        <option key={genre.id} value={genre.name}>
                          {formatGenre(genre.name)}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>

            {/* 초기화 및 적용 */}
            <div className="mobile-filter-actions">
              <button
                type="button"
                className="search-area-button"
                onClick={
                  mapMode === "academy"
                    ? handleResetFilters
                    : handleResetEventSearch
                }
              >
                초기화
              </button>

              <button
                type="button"
                className="search-area-button apply-filter-button"
                onClick={() => setIsMobileFilterOpen(false)}
              >
                {mapMode === "academy"
                  ? academyContentType === "short-term"
                    ? `${visibleShortTermClasses.length}개 단기 클래스 보기`
                    : `${visibleAcademies.length}개 학원 보기`
                  : `${visibleEvents.length}개 행사 보기`}
              </button>
            </div>

            
          </section>
        </div>
      )}

      {/* 모바일 지도 영역 및 주변 검색 */}
      {!isAdminMode && (
        <div className="mobile-area-search">
          <div className="map-search-control">
            <button
              type="button"
              className="search-area-button"
              onClick={
                mapMode === "academy"
                  ? handleSearchThisArea
                  : handleSearchEventsThisArea
              }
              disabled={!mapBounds}
            >
              <span className="search-area-icon">⌖</span>
              이 지역으로 검색
            </button>

            <button
              type="button"
              className="search-area-button"
              onClick={
                mapMode === "academy"
                  ? handleSearchNearby
                  : handleSearchEventsNearby
              }
              disabled={
                mapMode === "academy"
                  ? nearbyLoading
                  : eventNearbyLoading
              }
            >
              {mapMode === "academy"
                ? nearbyLoading
                  ? "위치 확인 중..."
                  : "내 주변 학원 · 단기 클래스 찾기"
                : eventNearbyLoading
                  ? "위치 확인 중..."
                  : "내 주변 행사 찾기"}
            </button>
          </div>

          {locationError && (
            <p className="location-error">{locationError}</p>
          )}
        </div>
      )}
        <div className="map-wrapper">
          <MapView
            academyContentType={academyContentType}
            academies={visibleAcademies}
            events={visibleEvents}
            shortTermClasses={visibleShortTermClasses}
            mode={mapMode}
            onSelect={handleSelectAcademy}
            onSelectEvent={handleSelectEvent}
            onSelectShortTermClass={handleSelectShortTermClass}
            selectedAcademyId={selectedAcademy?.id}
            selectedEventId={selectedEvent?.id}
            selectedShortTermClassId={selectedShortTermClass?.id}
            sidebarWidth={sidebarWidth}
            onBoundsChange={handleBoundsChange}
            fitBoundsTrigger={fitBoundsTrigger}
            userLocation={userLocation}
            isEventNearbySearchActive={isEventNearbySearchActive}
            nearbyRadius={nearbyRadius}
            onNearbyRadiusChange={setNearbyRadius}
          />
        </div>
      
      </main>

      {/* 모바일 전용 하단 플로팅 모드 전환 */}
      {!isAdminMode && !isMobileFilterOpen && (
  <div className="mobile-mode-switcher">
    <button
      type="button"
      className={mapMode === "academy" ? "active" : ""}
      onClick={() => handleChangeMapMode("academy")}
      aria-pressed={mapMode === "academy"}
    >
      <span>학원 · 단기 클래스</span>
    </button>

    <button
      type="button"
      className={mapMode === "event" ? "active" : ""}
      onClick={() => handleChangeMapMode("event")}
      aria-pressed={mapMode === "event"}
    >
      <span>행사</span>
    </button>
  </div>
)}
    </div>
  );
}

export default App;
  