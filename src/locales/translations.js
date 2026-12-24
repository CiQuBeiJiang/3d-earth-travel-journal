export const translations = {
    en: {
        app: {
            title: 'Huanji',
            onePlace: '{count} place',
            places: '{count} places',
            oneCity: '{count} city',
            cities: '{count} cities',
            oneCountry: '{count} country or region, ',
            countries: '{count} countries and regions, ',
            yearRange: ', {from} to {to}',
            inYear: ', {from}',
            addMemory: 'Add Memory',
            playJourney: 'Play Journey',
            stop: 'Stop',
            settings: 'Settings',
            hideInterface: 'Hide interface (H)',
            showInterface: 'Show interface (H)',
            loadFailed: 'Could not read the saved memories. Reload the page to try again.'
        },
        timeline: {
            all: 'All',
            undated: 'No date',
            empty: 'No memories yet. Start with your first place.'
        },
        wishes: {
            title: 'Places to Visit',
            one: '{count} place still to visit',
            count: '{count} places still to visit',
            start: 'Where to next?',
            marker: 'To visit',
            showOnGlobe: 'Show on the globe',
            empty: 'Add a place you dream of. It shows on the globe as an unlit ring, and lights up once you have been there.',
            place: 'Place',
            placePlaceholder: 'Where do you want to go?',
            note: 'Why you want to go',
            notePlaceholder: 'What draws you there? (optional)',
            add: 'Add to the list',
            searching: 'Searching',
            searchFailed: 'Could not reach the map search. Check the connection and try again.',
            saveFailed: 'Could not save this change. The browser may be out of space or blocking storage.',
            visited: 'I have been here',
            visitedTitle: 'You made it to {city}',
            editNote: 'Edit note',
            saveNote: 'Save',
            delete: 'Remove from the list',
            deleteConfirm: 'Remove {city} from the places to visit?'
        },
        settings: {
            title: 'Settings',
            language: 'Language',
            fontSize: {
                title: 'Font Size',
                small: 'Small',
                medium: 'Medium',
                large: 'Large'
            },
            direction: {
                title: 'Rotation direction',
                right: 'To the right',
                left: 'To the left'
            },
            speed: {
                title: 'Rotation speed',
                stop: 'Stopped',
                slow: 'Slow',
                medium: 'Medium',
                fast: 'Fast'
            },
            borders: {
                title: 'Country borders',
                off: 'Off',
                thin: 'Thin',
                thick: 'Thick'
            },
            wishes: {
                title: 'Places to visit on the globe',
                show: 'Show',
                hide: 'Hide'
            },
            dataManagement: 'Data Management',
            exportBackup: 'Export Backup',
            importBackup: 'Import Backup',
            storedInBrowser: 'Memories and photos are saved in this browser only. Export a backup now and then, and use it to move to another device.',
            exportDone: 'Backup exported.',
            exportFailed: 'Could not export the backup. Please try again.',
            importConfirm: 'Replace everything here with the {count} memories in this backup?',
            importConfirmWishes: 'Replace everything here with the {count} memories and {wishes} places to visit in this backup?',
            importDone: 'Backup imported. The page will reload.',
            importDoneMissing: 'Backup imported, but {count} photos were not inside the file and need to be added again. The page will reload.',
            importFailed: 'Could not import this file. Nothing was changed.'
        },
        tags: {
            vacation: 'Vacation',
            business: 'Business',
            nature: 'Nature',
            city: 'City',
            food: 'Food'
        },
        shortcuts: {
            title: 'Keyboard Shortcuts',
            tip: 'Tip: the globe looks best in full screen.',
            pauseRotation: 'Pause / Resume',
            spacebar: 'Space',
            closePanel: 'Close Details Panel',
            escape: 'ESC',
            toggleImmersive: 'Hide / Show Interface',
            ctrlH: 'H'
        },
        locationForm: {
            title: 'Add New Memory',
            editTitle: 'Edit Memory',
            cityNotFound: 'Could not find this city on the map. Try another spelling.',
            removePhoto: 'Remove photo',
            cityDetails: 'City & Details',
            cityName: 'City Name',
            cityNamePlaceholder: 'e.g., Kyoto, Japan',
            date: 'Date',
            year: 'Year',
            month: 'Month',
            travelogue: 'Title',
            traveloguePlaceholder: 'Title of your journey...',
            description: 'Experience Description (Markdown Supported)',
            descriptionPlaceholder: 'What did you see? Who did you meet? How was the food?',
            tags: 'Tags',
            selectTags: 'Select primary tag...',
            photos: 'Photos',
            selectPhotos: 'Select Photos from Computer',
            selectPhotosPlaceholder: 'Choose Files...',
            addPhoto: 'Add Photo',
            cancel: 'Cancel',
            save: 'Save Memory',
            saveFailed: 'Could not save this memory. The browser may be out of space or blocking storage.',
            photosSkipped: 'These photos could not be read: {names}'
        },
        locationDetails: {
            close: 'Close',
            delete: 'Delete this memory',
            edit: 'Edit this memory',
            previous: 'Previous stop',
            next: 'Next stop',
            deleteConfirm: 'Are you sure you want to delete the travel log for {city}?',
            deleteFailed: 'Could not delete this memory. Please try again.'
        }
    },
    zh: {
        app: {
            title: '寰迹',
            onePlace: '{count} 个地方',
            places: '{count} 个地方',
            oneCity: '{count} 座城市',
            cities: '{count} 座城市',
            oneCountry: '{count} 个国家和地区，',
            countries: '{count} 个国家和地区，',
            yearRange: '，{from} 至 {to}',
            inYear: '，{from} 年',
            addMemory: '添加记忆',
            playJourney: '播放旅程',
            stop: '停止播放',
            settings: '设置',
            hideInterface: '隐藏界面（H）',
            showInterface: '显示界面（H）',
            loadFailed: '没能读取已保存的记忆，请刷新页面再试一次。'
        },
        timeline: {
            all: '全部',
            undated: '未注明时间',
            empty: '还没有记忆，从第一个地方开始吧。'
        },
        wishes: {
            title: '想去清单',
            one: '还想去 {count} 个地方',
            count: '还想去 {count} 个地方',
            start: '下一站想去哪里？',
            marker: '想去',
            showOnGlobe: '在地球上显示',
            empty: '写下一个想去的地方。它会在地球上显示为一圈未点亮的光，去过之后再点亮。',
            place: '想去的地方',
            placePlaceholder: '想去哪里？',
            note: '想去的理由',
            notePlaceholder: '为什么想去？（可不填）',
            add: '加入清单',
            searching: '正在查找',
            searchFailed: '没能连上地图搜索，请检查网络后再试一次。',
            saveFailed: '没能保存这次改动，可能是浏览器空间不足或禁止了存储。',
            visited: '去过了，点亮它',
            visitedTitle: '终于到了{city}',
            editNote: '修改备注',
            saveNote: '保存',
            delete: '从清单里移除',
            deleteConfirm: '要把{city}从想去清单里移除吗？'
        },
        settings: {
            title: '系统设置',
            language: '界面语言',
            fontSize: {
                title: '字体大小',
                small: '小',
                medium: '中',
                large: '大'
            },
            direction: {
                title: '旋转方向',
                right: '向右',
                left: '向左'
            },
            speed: {
                title: '旋转速度',
                stop: '停止',
                slow: '慢',
                medium: '中',
                fast: '快'
            },
            borders: {
                title: '国界线',
                off: '关闭',
                thin: '细',
                thick: '粗'
            },
            wishes: {
                title: '想去的光点',
                show: '显示',
                hide: '隐藏'
            },
            dataManagement: '数据管理',
            exportBackup: '导出备份',
            importBackup: '导入备份',
            storedInBrowser: '记忆和照片只保存在当前浏览器里。建议定期导出备份，换设备时也用它搬过去。',
            exportDone: '备份已导出。',
            exportFailed: '备份导出失败，请再试一次。',
            importConfirm: '用备份里的 {count} 条记忆替换这里的全部内容吗？',
            importConfirmWishes: '用备份里的 {count} 条记忆和 {wishes} 个想去的地方替换这里的全部内容吗？',
            importDone: '备份已导入，页面将重新加载。',
            importDoneMissing: '备份已导入，但有 {count} 张照片不在备份文件里，需要重新添加。页面将重新加载。',
            importFailed: '无法导入这个文件，现有内容没有改动。'
        },
        tags: {
            vacation: '度假旅行',
            business: '商务出差',
            nature: '自然风光',
            city: '城市探索',
            food: '美食打卡'
        },
        shortcuts: {
            title: '快捷键说明',
            tip: '提示：全屏下看地球效果更好。',
            pauseRotation: '暂停 / 恢复自转',
            spacebar: '空格 (Space)',
            closePanel: '关闭详情面板',
            escape: 'ESC',
            toggleImmersive: '隐藏 / 显示界面',
            ctrlH: 'H'
        },
        locationForm: {
            title: '新增旅行记忆',
            editTitle: '编辑旅行记忆',
            cityNotFound: '地图上找不到这个城市，请换个写法试试。',
            removePhoto: '移除照片',
            cityDetails: '城市与细节',
            cityName: '城市名称',
            cityNamePlaceholder: '例如：中国 成都',
            date: '时间',
            year: '年',
            month: '月',
            travelogue: '标题',
            traveloguePlaceholder: '这段旅程的主标题...',
            description: '经历描述（支持 Markdown 语法）',
            descriptionPlaceholder: '你看到了什么？遇见了谁？食物味道如何？',
            tags: '标签分类',
            selectTags: '选择关联标签...',
            photos: '照片精选',
            selectPhotos: '从电脑中选择照片',
            selectPhotosPlaceholder: '点击选择文件...',
            addPhoto: '添加图片',
            cancel: '取消',
            save: '保存记忆',
            saveFailed: '这段记忆没能保存，可能是浏览器空间不足或禁止了存储。',
            photosSkipped: '这些照片无法读取：{names}'
        },
        locationDetails: {
            close: '关闭',
            delete: '删除这段记忆',
            edit: '编辑这段记忆',
            previous: '上一站',
            next: '下一站',
            deleteConfirm: '确定要删除 {city} 的旅行记录吗？',
            deleteFailed: '没能删除这段记忆，请再试一次。'
        }
    }
};
