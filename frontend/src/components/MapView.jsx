
import { useEffect, useRef, useState } from "react";
import { loadKakaoSDK } from "../utils/kakao";

function MapView({
  academies = [],
  events = [],
  shortTermClasses = [],
  mode = "academy",
  academyContentType = "academy",
  onSelect,
  onSelectEvent,
  onSelectShortTermClass,
  selectedAcademyId,
  selectedEventId,
  selectedShortTermClassId,
  sidebarWidth,
  onBoundsChange,
  fitBoundsTrigger = 0,
  userLocation,
  isEventNearbySearchActive = false,

    // 주변 검색 반경
  nearbyRadius = 5,
  onNearbyRadiusChange,
}) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const userCircleRef = useRef(null);
  const userOverlayRef = useRef(null);
  const initialBoundsSet = useRef(false);
  const lastFitTrigger = useRef(0);
  const previousPanelOffsetRef = useRef(0);

const [isRadiusPanelOpen, setIsRadiusPanelOpen] = useState(false);

  const [mapInstance, setMapInstance] = useState(null);
  const [error, setError] = useState("");

  // 현재 지도 영역의 좌표 전달
  const reportBounds = () => {
    if (!mapRef.current || !window.kakao) return;

    const bounds = mapRef.current.getBounds();
    const southWest = bounds.getSouthWest();
    const northEast = bounds.getNorthEast();

    onBoundsChange?.({
      south: southWest.getLat(),
      west: southWest.getLng(),
      north: northEast.getLat(),
      east: northEast.getLng(),
    });
  };


  // 하단 패널이 지도 영역을 가리는 높이 계산
  const getMobilePanelOverlap = () => {
    if (window.innerWidth > 768 || !mapElement.current) {
      return 0;
    }

    const mapRect = mapElement.current.getBoundingClientRect();

    const hasSelection =
      selectedAcademyId != null ||
      selectedEventId != null ||
      selectedShortTermClassId != null;


    const panel = document.querySelector(
      hasSelection ? ".detail-panel.visible" : ".sidebar"
    );

    if (!panel) return 0;

    const panelRect = panel.getBoundingClientRect();

    const overlapTop = Math.max(mapRect.top, panelRect.top);
    const overlapBottom = Math.min(mapRect.bottom, panelRect.bottom);

    return Math.max(0, overlapBottom - overlapTop);
  };

  // 하단 패널을 제외한 영역의 중심으로 지도 이동
  const centerMapOn = (position) => {
    const map = mapRef.current;
    if (!map) return;

    const overlap = getMobilePanelOverlap();

    previousPanelOffsetRef.current = overlap / 2;

    map.setCenter(position);

    if (overlap > 0) {
      map.panBy(0, -overlap / 2);
    }
  };

 
  // 하단 패널을 제외한 영역에 모든 마커 표시
  const fitBoundsToVisibleArea = (bounds) => {
    const map = mapRef.current;

    if (!map || !window.kakao || !mapElement.current) return;

    const overlap = getMobilePanelOverlap();

    // 위, 오른쪽, 아래, 왼쪽 순서로 여백 설정
    map.setBounds(
      bounds,
      30,
      30,
      overlap + 30,
      30
    );

    previousPanelOffsetRef.current = overlap / 2;
  };


  // 지도 초기화
  useEffect(() => {
    let cancelled = false;

    const initializeMap = async () => {
      try {
        const kakao = await loadKakaoSDK();

        if (cancelled || !mapElement.current) return;

        const map = new kakao.maps.Map(mapElement.current, {
          center: new kakao.maps.LatLng(37.5563, 126.9236),
          level: 5,
        });

        mapRef.current = map;
        setMapInstance(map);
      } catch (err) {
        console.error(err);
        if (!cancelled) setError(err.message);
      }
    };

    initializeMap();

    return () => {
      cancelled = true;
      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];
      mapRef.current = null;
    };
  }, []);

  // 지도 이동 및 확대/축소가 끝나면 영역 좌표 갱신
  useEffect(() => {
    if (!mapInstance) return;

    const handleIdle = () => reportBounds();

    window.kakao.maps.event.addListener(
      mapInstance,
      "idle",
      handleIdle
    );

    reportBounds();

    return () => {
      window.kakao.maps.event.removeListener(
        mapInstance,
        "idle",
        handleIdle
      );
    };
  }, [mapInstance, onBoundsChange]);

  // 내 위치 원판 표시
  useEffect(() => {
    if (!mapInstance || !window.kakao || !userLocation) return;

    const kakao = window.kakao;

    const position = new kakao.maps.LatLng(
      userLocation.latitude,
      userLocation.longitude
    );

    if (userCircleRef.current) {
      userCircleRef.current.setMap(null);
    }

    if (userOverlayRef.current) {
      userOverlayRef.current.setMap(null);
    }

    const circle = new kakao.maps.Circle({
      center: position,
      radius: 100,
      strokeWeight: 2,
      strokeColor: "#4285F4",
      strokeOpacity: 0.8,
      fillColor: "#4285F4",
      fillOpacity: 0.15,
      map: mapInstance,
    });

    userCircleRef.current = circle;

    const dot = document.createElement("div");

    dot.style.cssText = `
      width: 16px;
      height: 16px;
      background: #4285F4;
      border: 3px solid white;
      border-radius: 50%;
      box-shadow: 0 1px 5px rgba(0, 0, 0, 0.35);
      box-sizing: border-box;
    `;

    const overlay = new kakao.maps.CustomOverlay({
      position,
      content: dot,
      xAnchor: 0.5,
      yAnchor: 0.5,
      zIndex: 10,
      map: mapInstance,
    });

    userOverlayRef.current = overlay;

    return () => {
      circle.setMap(null);
      overlay.setMap(null);
    };
  }, [mapInstance, userLocation]);

// 모바일 하단 패널 높이 변경 감지
    useEffect(() => {
      if (!mapInstance) return;

      const updateMapOffset = () => {
      const nextOffset = getMobilePanelOverlap() / 2;

      const delta =
        nextOffset - previousPanelOffsetRef.current;

      if (Math.abs(delta) > 1) {
        mapInstance.panBy(0, -delta);
      }

      previousPanelOffsetRef.current = nextOffset;
    };

  const hasSelection =
    selectedAcademyId != null ||
    selectedEventId != null ||
    selectedShortTermClassId != null;

  const panel = document.querySelector(
    hasSelection ? ".detail-panel.visible" : ".sidebar"
  );

  const observer = panel
    ? new ResizeObserver(updateMapOffset)
    : null;

  if (panel) {
    observer.observe(panel);
  }

  window.addEventListener("resize", updateMapOffset);

  const frame = requestAnimationFrame(updateMapOffset);

  return () => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    window.removeEventListener("resize", updateMapOffset);
  };
}, [
  mapInstance,
  selectedAcademyId,
  selectedEventId,
  mode,
  selectedShortTermClassId,
]);

  // 학원 / 이벤트 마커 업데이트
  useEffect(() => {
    if (!mapInstance || !window.kakao) return;

    const kakao = window.kakao;
    const bounds = new kakao.maps.LatLngBounds();

   const activeItems =
    mode === "academy"
      ? academyContentType === "short-term"
        ? shortTermClasses.map((item) => ({
            ...item,
            type: "short-term-class",
          }))
        : academies
      : events;

    // 마커 이미지 생성 함수
    const createMarkerImage = (color, isSelected = false) => {
      const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="42" viewBox="0 0 36 42">
          <path
            d="M18 1 C8.6 1 1 8.6 1 18 C1 29 18 41 18 41 C18 41 35 29 35 18 C35 8.6 27.4 1 18 1Z"
            fill="${color}"
            stroke="${isSelected ? "#263238" : "white"}"
            stroke-width="${isSelected ? 3 : 2}"
          />
          <circle cx="18" cy="18" r="6" fill="white"/>
        </svg>
      `;

      const imageUrl =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(svg);

      return new kakao.maps.MarkerImage(
        imageUrl,
        new kakao.maps.Size(36, 42),
        {
          offset: new kakao.maps.Point(18, 42),
        }
      );
    };

    // 학원 마커
    const academyNormalImage = createMarkerImage("#4285F4");
    const academySelectedImage = createMarkerImage("#FF7A00", true);

    // 배틀 마커
    const battleNormalImage = createMarkerImage("#8B5CF6");
    const battleSelectedImage = createMarkerImage("#FF7A00", true);

    //단기 클래스 마커
    const shortTermNormalImage = createMarkerImage("#EC4899");
    const shortTermSelectedImage = createMarkerImage("#FF7A00", true);

    // 공연 마커
    const performanceNormalImage = createMarkerImage("#14B8A6");
    const performanceSelectedImage = createMarkerImage("#FF7A00", true);

    // 기타 이벤트 마커
    const defaultEventImage = createMarkerImage("#64748B");
    const defaultEventSelectedImage = createMarkerImage("#FF7A00", true);

    // 기존 마커 삭제
    markersRef.current.forEach((marker) => {
      marker.setMap(null);
    });

    markersRef.current = [];

    // 현재 모드의 데이터로 새 마커 생성
    activeItems.forEach((item) => {
      const lat = Number(item.latitude);
      const lng = Number(item.longitude);

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        item.latitude == null ||
        item.longitude == null
      ) {
        return;
      }

      const position = new kakao.maps.LatLng(lat, lng);

      const isSelected =
        item.type === "short-term-class"
          ? String(item.id) === String(selectedShortTermClassId)
          : mode === "academy"
            ? String(item.id) === String(selectedAcademyId)
            : String(item.id) === String(selectedEventId);

      // 이벤트 유형에 따른 마커 이미지 선택
      let markerImage;

      if (mode === "academy") {
        const isShortTermClass = item.type === "short-term-class";

        if (isShortTermClass) {
          markerImage = isSelected
            ? shortTermSelectedImage
            : shortTermNormalImage;
        } else {
          markerImage = isSelected
            ? academySelectedImage
            : academyNormalImage;
        }
      } else {
        const category = String(item.category || "").toUpperCase();

        if (category === "BATTLE") {
          markerImage = isSelected
            ? battleSelectedImage
            : battleNormalImage;
        } else if (category === "PERFORMANCE") {
          markerImage = isSelected
            ? performanceSelectedImage
            : performanceNormalImage;
        } else {
          markerImage = isSelected
            ? defaultEventSelectedImage
            : defaultEventImage;
        }
      }

      const marker = new kakao.maps.Marker({
        position,
        map: mapInstance,
        title: item.name || item.title || "",
        image: markerImage,
        zIndex: isSelected ? 10 : 1,
      });

      kakao.maps.event.addListener(marker, "click", () => {
        if (mode === "academy") {
          if (item.type === "short-term-class") {
            onSelectShortTermClass?.(item);
          } else {
            onSelect?.(item);
          }
        } else {
          onSelectEvent?.(item);
        }
      });

      markersRef.current.push(marker);
      bounds.extend(position);
    });

    // 최초 데이터가 들어왔을 때 모든 마커 표시
    if (
      markersRef.current.length > 0 &&
      !initialBoundsSet.current
    ) {
      fitBoundsToVisibleArea(bounds);
      initialBoundsSet.current = true;
    }
  }, [
    mapInstance,
    academies,
    events,
    mode,
    academyContentType,
    onSelect,
    onSelectEvent,
    selectedAcademyId,
    selectedEventId,
    shortTermClasses,
    selectedShortTermClassId,
    onSelectShortTermClass,
  ]);

  
  

  
  // 검색 버튼을 눌렀을 때 현재 모드의 항목 전체 표시
  useEffect(() => {
    if (!mapInstance || !window.kakao) return;
    if (lastFitTrigger.current === fitBoundsTrigger) return;

    lastFitTrigger.current = fitBoundsTrigger;

    const kakao = window.kakao;

    const activeItems =
      mode === "academy"
        ? academyContentType === "short-term"
          ? shortTermClasses.map((item) => ({
              ...item,
              type: "short-term-class",
            }))
          : academies
        : events;

    const bounds = new kakao.maps.LatLngBounds();
    let hasPosition = false;

    // 내 주변 이벤트 검색이면 사용자 위치 포함
    if (
      mode === "event" &&
      isEventNearbySearchActive &&
      userLocation
    ) {
      const position = new kakao.maps.LatLng(
        Number(userLocation.latitude),
        Number(userLocation.longitude)
      );

      bounds.extend(position);
      hasPosition = true;
    }

    // 현재 표시 중인 항목 좌표 추가
    activeItems.forEach((item) => {
      const lat = Number(item.latitude);
      const lng = Number(item.longitude);

      if (
        item.latitude == null ||
        item.longitude == null ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng)
      ) {
        return;
      }

      bounds.extend(new kakao.maps.LatLng(lat, lng));
      hasPosition = true;
    });

    if (!hasPosition) return;

    fitBoundsToVisibleArea(bounds);
  }, [
    mapInstance,
    fitBoundsTrigger,
    mode,
    academyContentType,
    academies,
    events,
    userLocation,
    isEventNearbySearchActive,
    selectedShortTermClassId,
    shortTermClasses,
  ]);

// 선택된 학원, 단기 클래스 또는 이벤트가 변경될 때만 이동
const previousSelectionRef = useRef({
  mode: null,
  type: null,
  id: null,
});

useEffect(() => {
  if (!mapInstance || !window.kakao) return;

  const isShortTermSelected =
    mode === "academy" && selectedShortTermClassId != null;

  const selectionType =
    mode === "event"
      ? "event"
      : isShortTermSelected
        ? "short-term-class"
        : "academy";

  const activeSelectedId =
    selectionType === "event"
      ? selectedEventId
      : selectionType === "short-term-class"
        ? selectedShortTermClassId
        : selectedAcademyId;

  const previous = previousSelectionRef.current;

  if (
    previous.mode === mode &&
    previous.type === selectionType &&
    String(previous.id) === String(activeSelectedId)
  ) {
    return;
  }

  previousSelectionRef.current = {
    mode,
    type: selectionType,
    id: activeSelectedId,
  };

  if (activeSelectedId == null) return;

  const activeItems =
    selectionType === "short-term-class"
      ? shortTermClasses
      : selectionType === "academy"
        ? academies
        : events;

  const selectedItem = activeItems.find(
    (item) => String(item.id) === String(activeSelectedId)
  );

  if (
    !selectedItem ||
    selectedItem.latitude == null ||
    selectedItem.longitude == null
  ) {
    return;
  }

  const position = new window.kakao.maps.LatLng(
    Number(selectedItem.latitude),
    Number(selectedItem.longitude)
  );

  centerMapOn(position);
}, [
  mapInstance,
  mode,
  selectedAcademyId,
  selectedEventId,
  selectedShortTermClassId,
  academies,
  shortTermClasses,
  events,
]);

  // 사이드바 크기 변경 시 지도 재계산
  useEffect(() => {
    if (!mapInstance) return;

    const center = mapInstance.getCenter();

    const frame = requestAnimationFrame(() => {
      mapInstance.relayout();
      mapInstance.setCenter(center);
      reportBounds();
    });

    return () => cancelAnimationFrame(frame);
  }, [mapInstance, sidebarWidth]);

  return (
    <div className="map-wrapper">
      {error && (
        <div className="map-error">
          <p>지도를 불러오지 못했습니다.</p>
          <p>{error}</p>
        </div>
      )}

      <div
        ref={mapElement}
        className="kakao-map"
      />
      {/* 주변 검색 거리 설정 */}
<div
  className="map-radius-control"
  onMouseDown={(e) => e.stopPropagation()}
  onTouchStart={(e) => e.stopPropagation()}
>
  {isRadiusPanelOpen && (
    <div className="map-radius-panel">
      <div className="map-radius-header">
        <span>주변 검색 거리</span>
        <strong>{nearbyRadius}km</strong>
      </div>

      <input
        type="range"
        min="1"
        max="20"
        step="1"
        value={nearbyRadius}
        onChange={(e) =>
          onNearbyRadiusChange?.(Number(e.target.value))
        }
        className="map-radius-slider"
      />

      <div className="map-radius-range">
        <span>1km</span>
        <span>20km</span>
      </div>
    </div>
  )}

  <button
    type="button"
    className={`map-radius-button ${
      isRadiusPanelOpen ? "active" : ""
    }`}
    onClick={() =>
      setIsRadiusPanelOpen((prev) => !prev)
    }
    aria-label="주변 검색 거리 설정"
    aria-expanded={isRadiusPanelOpen}
  >
    <span>⌖</span>
  </button>
</div>
    </div>
  );
}

export default MapView;
