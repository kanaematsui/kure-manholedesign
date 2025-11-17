// グローバル変数
let map;
let markers = [];
let manholeData = [];
let activeMarker = null;
let isCollapsed = false;

// 初期化
document.addEventListener('DOMContentLoaded', function() {
    initializeMap();
    setupEventListeners();
    setupTabListeners();
    // ページ読み込み時に自動的にCSVを読み込む
    loadDefaultCSV();
});

// 地図の初期化
function initializeMap() {
    // 日本の中心（東京）を初期位置に設定
    const japanCenter = [36.2048, 138.2529];
    const zoomLevel = 4;

    map = L.map('map').setView(japanCenter, zoomLevel);

    // OpenStreetMapのタイルを追加
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18,
    }).addTo(map);
}

// イベントリスナーの設定
function setupEventListeners() {
    // アップロード機能は削除
    // すべてのイベントリスナー設定は不要
}

// デフォルトCSVを読み込む
function loadDefaultCSV() {
    fetch('design-manhole-list-1.csv')
        .then(response => {
            if (!response.ok) {
                throw new Error('CSVファイルの読み込みに失敗しました');
            }
            return response.text();
        })
        .then(csv => {
            const data = parseCSV(csv);
            if (data.length === 0) {
                showError('CSVファイルが空です');
                return;
            }
            manholeData = data;
            displayData();
        })
        .catch(error => {
            showError('CSVファイルの読み込みに失敗しました: ' + error.message);
        });
}

// タブリスナーの設定
function setupTabListeners() {
    const tabButtons = document.querySelectorAll('.tab-button');
    
    tabButtons.forEach(button => {
        button.addEventListener('click', function() {
            const tab = this.getAttribute('data-tab');
            switchTab(tab);
        });
    });
}

// タブ切り替え
function switchTab(tab) {
    const mapContainer = document.querySelector('.map-container');
    const tableContainer = document.getElementById('tableContainer');
    const tabButtons = document.querySelectorAll('.tab-button');
    
    // ボタンの状態を更新
    tabButtons.forEach(button => {
        button.classList.toggle('active', button.getAttribute('data-tab') === tab);
    });
    
    // コンテナの表示/非表示を切り替え
    if (tab === 'map') {
        mapContainer.style.display = 'block';
        tableContainer.style.display = 'none';
        // Leafletが地図を再描画する必要がある場合
        setTimeout(() => {
            if (map) map.invalidateSize();
        }, 100);
    } else {
        mapContainer.style.display = 'none';
        tableContainer.style.display = 'block';
    }
}

// ファイル選択時の処理

// CSV解析
function parseCSV(csv) {
    const lines = csv.trim().split('\n');
    const data = [];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        
        // 空行をスキップ
        if (!line) continue;

        // CSVをパース（シンプルな実装）
        const parts = line.split(',').map(p => p.trim());

        if (parts.length < 3) {
            console.warn(`行 ${i + 1}: 不正な形式 - ${line}`);
            continue;
        }

        const name = parts[0];
        const latitude = parseFloat(parts[1]);
        const longitude = parseFloat(parts[2]);

        // 緯度経度の妥当性チェック
        if (isNaN(latitude) || isNaN(longitude)) {
            console.warn(`行 ${i + 1}: 緯度経度が無効 - ${line}`);
            continue;
        }

        // 日本の範囲チェック（大まかな範囲）
        if (latitude < 20 || latitude > 45 || longitude < 123 || longitude > 146) {
            console.warn(`行 ${i + 1}: 日本の範囲外 - ${line}`);
            continue;
        }

        data.push({
            name: name,
            latitude: latitude,
            longitude: longitude
        });
    }

    return data;
}

// データ表示
function displayData() {
    clearMap();
    updateSummary();
    updateManholeList();
    updateTable();
    displayMarkersOnMap();
    updateUIState();
}

// サマリー更新
function updateSummary() {
    const totalCount = document.getElementById('totalCount');
    const centerLocation = document.getElementById('centerLocation');

    totalCount.textContent = manholeData.length;

    if (manholeData.length > 0) {
        const firstManhole = manholeData[0];
        // 緯度経度から地域名を推定（簡易版）
        const regionName = estimateRegion(firstManhole.latitude, firstManhole.longitude);
        centerLocation.textContent = regionName;
    }
}

// 地域推定（緯度経度から）
function estimateRegion(lat, lng) {
    // 主要都市の座標
    const regions = [
        { name: '北海道', lat: 43.2, lng: 127 },
        { name: '東北地方', lat: 40.5, lng: 141 },
        { name: '関東地方', lat: 36.5, lng: 139.5 },
        { name: '甲信越地方', lat: 37.5, lng: 138 },
        { name: '東海地方', lat: 35, lng: 137 },
        { name: '北陸地方', lat: 36.5, lng: 136 },
        { name: '近畿地方', lat: 35, lng: 135.5 },
        { name: '中国地方', lat: 35, lng: 133 },
        { name: '四国地方', lat: 33.5, lng: 134 },
        { name: '九州地方', lat: 32.5, lng: 131 },
        { name: '沖縄地方', lat: 26.5, lng: 128 }
    ];

    let closest = regions[0];
    let minDistance = Infinity;

    regions.forEach(region => {
        const distance = Math.sqrt(
            Math.pow(lat - region.lat, 2) + Math.pow(lng - region.lng, 2)
        );
        if (distance < minDistance) {
            minDistance = distance;
            closest = region;
        }
    });

    return closest.name;
}

// マンホール一覧更新
function updateManholeList() {
    const list = document.getElementById('manholeList');
    list.innerHTML = '';

    if (manholeData.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-content">
                    <div class="empty-state-icon">📂</div>
                    <p>CSVファイルをアップロードして開始</p>
                </div>
            </div>
        `;
        return;
    }

    manholeData.forEach((manhole, index) => {
        const item = document.createElement('div');
        item.className = 'manhole-item';
        item.textContent = manhole.name;
        item.addEventListener('click', () => {
            focusManhole(index);
        });
        list.appendChild(item);
    });
}

// マンホールにフォーカス
function focusManhole(index) {
    const manhole = manholeData[index];
    
    // 地図を移動
    map.setView([manhole.latitude, manhole.longitude], 15);

    // マーカーをクリック
    if (markers[index]) {
        markers[index].openPopup();
        activeMarker = markers[index];
    }

    // リスト項目をハイライト
    const items = document.querySelectorAll('.manhole-item');
    items.forEach((item, i) => {
        item.classList.toggle('active', i === index);
    });
}

// テーブル更新
function updateTable() {
    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = '';

    manholeData.forEach((manhole) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${escapeHtml(manhole.name)}</td>
            <td>${manhole.latitude.toFixed(6)}</td>
            <td>${manhole.longitude.toFixed(6)}</td>
        `;
        tbody.appendChild(row);
    });
}

// 地図上にマーカーを表示
function displayMarkersOnMap() {
    manholeData.forEach((manhole, index) => {
        // マーカー作成
        const marker = L.marker([manhole.latitude, manhole.longitude], {
            icon: L.icon({
                iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
                shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                iconSize: [25, 41],
                iconAnchor: [12, 41],
                popupAnchor: [1, -34],
                shadowSize: [41, 41]
            })
        }).addTo(map);

        // ポップアップ
        marker.bindPopup(`
            <div style="font-size: 14px; min-width: 150px;">
                <strong>${escapeHtml(manhole.name)}</strong><br>
                <small>緯度: ${manhole.latitude.toFixed(6)}</small><br>
                <small>経度: ${manhole.longitude.toFixed(6)}</small>
            </div>
        `);

        // ポップアップが開かれたときの処理
        marker.on('popupopen', () => {
            activeMarker = marker;
            // リスト項目をハイライト
            const items = document.querySelectorAll('.manhole-item');
            items.forEach((item, i) => {
                item.classList.toggle('active', i === index);
            });
        });

        markers.push(marker);
    });

    // 最初のマンホールにフォーカス
    if (manholeData.length > 0) {
        focusManhole(0);
    }
}

// 地図をクリア
function clearMap() {
    markers.forEach(marker => {
        map.removeLayer(marker);
    });
    markers = [];
}

// UI状態の更新
function updateUIState() {
    const uploadArea = document.getElementById('uploadArea');
    const summaryCard = document.getElementById('summaryCard');
    const tableContainer = document.getElementById('tableContainer');
    const contentTabs = document.getElementById('contentTabs');
    const mapContainer = document.querySelector('.map-container');

    if (manholeData.length > 0) {
        uploadArea.classList.remove('initial-state');
        uploadArea.classList.add('collapsed');
        summaryCard.classList.add('active');
        summaryCard.classList.add('collapsed');
        tableContainer.classList.add('active');
        if (contentTabs) contentTabs.style.display = 'flex';
        if (mapContainer) mapContainer.style.display = 'block';
    } else {
        uploadArea.classList.add('initial-state');
        uploadArea.classList.remove('collapsed');
        summaryCard.classList.remove('active');
        summaryCard.classList.remove('collapsed');
        tableContainer.classList.remove('active');
        if (contentTabs) contentTabs.style.display = 'none';
        if (mapContainer) mapContainer.style.display = 'block';
    }
}

// エラーメッセージ表示
function showError(message) {
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.textContent = '❌ ' + message;
    errorDiv.classList.add('show');
    setTimeout(() => {
        errorDiv.classList.remove('show');
    }, 5000);
}

// 成功メッセージ表示
function showSuccess(message) {
    const successDiv = document.getElementById('successMessage');
    successDiv.textContent = '✅ ' + message;
    successDiv.classList.add('show');
    setTimeout(() => {
        successDiv.classList.remove('show');
    }, 3000);
}

// HTMLエスケープ
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}
