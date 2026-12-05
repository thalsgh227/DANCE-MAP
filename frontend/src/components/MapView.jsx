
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
}) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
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

  // 학원 마커 업데이트
  useEffect(() => {
    if (!mapInstance || !window.kakao) return;

    const kakao = window.kakao;
    const bounds = new kakao.maps.LatLngBounds();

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

      const marker = new kakao.maps.Marker({
        position,
        map: mapInstance,
        title: academy.name,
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
  }, [mapInstance, academies, onSelect]);

  // 검색 버튼을 눌렀을 때 검색된 학원 전체가 보이도록 지도 이동
  useEffect(() => {
    if (!mapInstance || !window.kakao) return;

    // 새로운 검색 요청이 아닌 경우 실행하지 않음
    if (
      !fitBoundsTrigger ||
      lastFitTrigger.current === fitBoundsTrigger
    ) {
      return;
    }

    lastFitTrigger.current = fitBoundsTrigger;

    const kakao = window.kakao;
    const bounds = new kakao.maps.LatLngBounds();
    const positions = [];

    // 검색 결과에 있는 학원 좌표 수집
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

      positions.push(position);
      bounds.extend(position);
    });

    // 검색 결과가 없으면 이동하지 않음
    if (positions.length === 0) return;

    // 학원이 하나만 있는 경우
    if (positions.length === 1) {
      const position = positions[0];

      // 중심 이동과 확대를 동시에 부드럽게 실행
      mapInstance.jump(position, 4, {
        animate: {
          duration: 600,
        },
      });

      return;
    }

    // 여러 학원이 있는 경우 전체 영역에 맞춤
    // 80px 여백을 확보하면서 부드럽게 이동
    mapInstance.panTo(bounds, 80);
  }, [mapInstance, fitBoundsTrigger, academies]);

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
