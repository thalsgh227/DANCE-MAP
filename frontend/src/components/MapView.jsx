
import { useEffect, useRef, useState } from "react";
import { loadKakaoSDK } from "../utils/kakao";

function MapView({
  academies = [],
  events = [],
  mode = "academy",
  onSelect,
  onSelectEvent,
  selectedAcademyId,
  selectedEventId,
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

  // 학원 / 이벤트 마커 업데이트
  useEffect(() => {
    if (!mapInstance || !window.kakao) return;

    const kakao = window.kakao;
    const bounds = new kakao.maps.LatLngBounds();

    const activeItems =
      mode === "academy" ? academies : events;

    const activeSelectedId =
      mode === "academy"
        ? selectedAcademyId
        : selectedEventId;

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

// 공연 마커
const performanceNormalImage = createMarkerImage("#14B8A6");
const performanceSelectedImage = createMarkerImage("#FF7A00", true);

    // 기타 이벤트 마커
    const defaultEventImage = createMarkerImage("#64748B");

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
        String(item.id) === String(activeSelectedId);

      // 이벤트 유형에 따른 마커 이미지 선택
      let markerImage;

      if (mode === "academy") {
        markerImage = isSelected
          ? academySelectedImage
          : academyNormalImage;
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
          markerImage = defaultEventImage;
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
          onSelect?.(item);
        } else {
          onSelectEvent?.(item);
        }
      });

      markersRef.current.push(marker);
      bounds.extend(position);
    });

    // 최초 데이터가 들어왔을 때 지도 범위 조정
    if (
      markersRef.current.length > 0 &&
      !initialBoundsSet.current
    ) {
      mapInstance.panTo(bounds, 80);
      initialBoundsSet.current = true;
    }
  }, [
    mapInstance,
    academies,
    events,
    mode,
    onSelect,
    onSelectEvent,
    selectedAcademyId,
    selectedEventId,
  ]);

  
  

  // 검색 버튼을 눌렀을 때 현재 모드의 항목 전체 표시
  useEffect(() => {
    if (!mapInstance || !window.kakao) return;
    if (lastFitTrigger.current === fitBoundsTrigger) return;

    lastFitTrigger.current = fitBoundsTrigger;

    const kakao = window.kakao;

    const activeItems =
      mode === "academy" ? academies : events;

    const positions = [];

    // 내 주변 이벤트 검색이면 사용자 위치 포함
    if (
      mode === "event" &&
      isEventNearbySearchActive &&
      userLocation
    ) {
      positions.push({
        lat: Number(userLocation.latitude),
        lng: Number(userLocation.longitude),
      });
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

      positions.push({ lat, lng });
    });

    if (positions.length === 0) return;

    // 전체 좌표 범위 계산
    const minLat = Math.min(...positions.map(p => p.lat));
    const maxLat = Math.max(...positions.map(p => p.lat));
    const minLng = Math.min(...positions.map(p => p.lng));
    const maxLng = Math.max(...positions.map(p => p.lng));

    // 중심 좌표
    const center = new kakao.maps.LatLng(
      (minLat + maxLat) / 2,
      (minLng + maxLng) / 2
    );

    // 범위에 맞는 목표 확대 수준 계산
    const latDiff = maxLat - minLat;
    const lngDiff = maxLng - minLng;

    const maxDiff = Math.max(latDiff, lngDiff);

    let targetLevel;

    if (maxDiff > 0.15) targetLevel = 8;
    else if (maxDiff > 0.08) targetLevel = 7;
    else if (maxDiff > 0.04) targetLevel = 6;
    else if (maxDiff > 0.015) targetLevel = 5;
    else if (maxDiff > 0.005) targetLevel = 4;
    else targetLevel = 3;
    // 마커 주변에 여유 공간을 확보하도록 한 단계 더 축소
targetLevel = Math.min(targetLevel + 1, 14);

    // 현재 지도 확대 수준과 목표 확대 수준 비교
    const currentLevel = mapInstance.getLevel();

    // 확대 수준이 다를 때만 변경
    if (currentLevel !== targetLevel) {
      mapInstance.setLevel(targetLevel, {
        animate: true,
      });
    }

    // 마커 클릭과 동일한 이동 애니메이션
    mapInstance.panTo(center);

  }, [
    mapInstance,
    fitBoundsTrigger,
    mode,
    academies,
    events,
    userLocation,
    isEventNearbySearchActive,
  ]);




  // 선택된 학원 또는 이벤트가 변경될 때만 이동
const previousSelectionRef = useRef({
  mode: null,
  id: null,
});

useEffect(() => {
  if (!mapInstance || !window.kakao) return;

  const activeSelectedId =
    mode === "academy"
      ? selectedAcademyId
      : selectedEventId;

  const previous = previousSelectionRef.current;

  // 실제 선택 항목이 변경되지 않았다면 이동하지 않음
  if (
    previous.mode === mode &&
    String(previous.id) === String(activeSelectedId)
  ) {
    return;
  }

  previousSelectionRef.current = {
    mode,
    id: activeSelectedId,
  };

  if (activeSelectedId == null) return;

  const activeItems =
    mode === "academy" ? academies : events;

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

  mapInstance.panTo(position);
}, [
  mapInstance,
  mode,
  selectedAcademyId,
  selectedEventId,
  academies,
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
