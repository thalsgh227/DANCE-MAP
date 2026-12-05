
import { useEffect, useRef, useState } from "react";
import { loadKakaoSDK } from "../utils/kakao";

const KAKAO_KEY = import.meta.env.VITE_KAKAO_MAP_KEY;

function MapView({
  academies = [],
  onSelect,
  selectedAcademyId,
  sidebarWidth,
  onBoundsChange,
  fitBoundsTrigger = 0,
  userLocation,
}) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const userCircleRef = useRef(null);
  const userOverlayRef = useRef(null);
  const initialBoundsSet = useRef(false);
  const lastFitTrigger = useRef(0);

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

        if (!cancelled) {
          setError(err.message);
        }
      }
    };

    initializeMap();

    return () => {
      cancelled = true;

      markersRef.current.forEach((marker) => {
        marker.setMap(null);
      });

      markersRef.current = [];
      mapRef.current = null;
    };
  }, []);

  // 지도 이동 및 확대/축소가 끝나면 영역 좌표 갱신
  useEffect(() => {
    if (!mapInstance) return;

    const handleIdle = () => {
      reportBounds();
    };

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

  // 기존 원판과 중앙 점 제거
  if (userCircleRef.current) {
    userCircleRef.current.setMap(null);
  }

  if (userOverlayRef.current) {
    userOverlayRef.current.setMap(null);
  }

  // 내 위치 중심의 반투명 원판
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

  // 중앙의 파란색 위치 점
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

  // 학원 마커 업데이트
useEffect(() => {
  if (!mapInstance || !window.kakao) return;

  const kakao = window.kakao;
  const bounds = new kakao.maps.LatLngBounds();

  // 마커 이미지 생성 함수
  const createMarkerImage = (color) => {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="36" height="42" viewBox="0 0 36 42">
        <path
          d="M18 1 C8.6 1 1 8.6 1 18 C1 29 18 41 18 41 C18 41 35 29 35 18 C35 8.6 27.4 1 18 1Z"
          fill="${color}"
          stroke="white"
          stroke-width="2"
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

  // 일반 마커와 선택 마커 이미지
  const normalImage = createMarkerImage("#4285F4");
  const selectedImage = createMarkerImage("#FF7A00");

  // 기존 마커 삭제
  markersRef.current.forEach((marker) => {
    marker.setMap(null);
  });

  markersRef.current = [];

  // 새 마커 생성
  academies.forEach((academy) => {
    const lat = Number(academy.latitude);
    const lng = Number(academy.longitude);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      !academy.latitude ||
      !academy.longitude
    ) {
      return;
    }

    const position = new kakao.maps.LatLng(lat, lng);

    // 현재 선택된 학원인지 확인
    const isSelected =
      String(academy.id) === String(selectedAcademyId);

    const marker = new kakao.maps.Marker({
      position,
      map: mapInstance,
      title: academy.name,
      image: isSelected ? selectedImage : normalImage,
      zIndex: isSelected ? 10 : 1,
    });

    kakao.maps.event.addListener(marker, "click", () => {
      onSelect?.(academy);
    });

    markersRef.current.push(marker);
    bounds.extend(position);
  });

  // 최초 학원 데이터가 들어왔을 때만 지도 범위 조정
  if (
    markersRef.current.length > 0 &&
    !initialBoundsSet.current
  ) {
    mapInstance.setBounds(bounds, 80);
    initialBoundsSet.current = true;
  }
}, [mapInstance, academies, onSelect, selectedAcademyId]);

 
 // 검색 버튼을 눌렀을 때 내 위치와 검색된 학원 전체 표시
useEffect(() => {
  if (!mapInstance || !window.kakao) return;

  if (
    !fitBoundsTrigger ||
    lastFitTrigger.current === fitBoundsTrigger
  ) {
    return;
  }

  lastFitTrigger.current = fitBoundsTrigger;

  const kakao = window.kakao;
  const bounds = new kakao.maps.LatLngBounds();

  let positionCount = 0;

  // 내 위치 추가
  if (userLocation) {
    const userPosition = new kakao.maps.LatLng(
      userLocation.latitude,
      userLocation.longitude
    );

    bounds.extend(userPosition);
    positionCount++;
  }

  // 검색된 학원 좌표 추가
  academies.forEach((academy) => {
    const lat = Number(academy.latitude);
    const lng = Number(academy.longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }

    const position = new kakao.maps.LatLng(lat, lng);

    bounds.extend(position);
    positionCount++;
  });

  // 표시할 좌표가 없으면 종료
  if (positionCount === 0) return;

  // 모든 좌표가 화면에 들어오도록 자동 확대/축소
  mapInstance.setBounds(bounds, 100, 80, 100, 80);

}, [mapInstance, fitBoundsTrigger, academies, userLocation]);

  // 선택된 학원으로 이동
  useEffect(() => {
    if (!mapInstance || !selectedAcademyId) return;

    const academy = academies.find(
      (item) => item.id === selectedAcademyId
    );

    if (!academy) return;

    const lat = Number(academy.latitude);
    const lng = Number(academy.longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }

    const position = new window.kakao.maps.LatLng(lat, lng);

    mapInstance.panTo(position);
  }, [mapInstance, selectedAcademyId, academies]);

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
    </div>
  );
}

export default MapView;
