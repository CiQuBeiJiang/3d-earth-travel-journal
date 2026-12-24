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
            dataManagement: 'Data Management',
            exportBackup: 'Export Backup',
            importBackup: 'Import Backup',
            storedInBrowser: 'Memories and photos are saved in this browser only. Export a backup now and then, and use it to move to another device.',
            exportDone: 'Backup exported.',
            exportFailed: 'Could not export the backup. Please try again.',
            importConfirm: 'Replace everything here with the {count} memories in this backup?',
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
        backup: {
            oneChange: '1 change is not backed up yet. It exists in this browser only.',
            changes: '{count} changes are not backed up yet. They exist in this browser only.',
            now: 'Back up now',
            later: 'Later',
            last: 'Last backup: {date}',
            never: 'No backup yet',
            checked: 'Backed up {memories} memories and {photos} photos. The file was checked and can be imported.'
        },
        locationForm: {
            title: 'New Memory',
            editTitle: 'Edit Memory',
            save: 'Save',
            draftSaved: 'Draft kept in this browser',
            draftFailed: 'Draft could not be saved',
            draftRestored: 'Picked up where you left off.',
            startOver: 'Start over',
            startOverConfirm: 'Throw away this draft?',
            dropPhotos: 'Drop or choose photos',
            choosePhotos: 'Add photos',
            dropHint: 'Fills in when and where',
            addPhoto: 'Add photos',
            removePhoto: 'Remove photo',
            makeCover: 'Use as cover',
            photosSkipped: 'These photos could not be read: {names}',
            fromPhotos: 'From the photos. Click to change.',
            when: 'When',
            where: 'Where',
            tags: 'Tags',
            year: 'Year',
            month: 'Month',
            day: 'Day',
            wholeMonth: 'Whole month',
            done: 'Done',
            placePlaceholder: 'e.g. Kyoto, Japan',
            findPlace: 'Find',
            finding: 'Looking up the place…',
            cityNotFound: 'Could not find this city on the map. Try another spelling.',
            lookupFailed: 'Could not reach the map service. Try again, or type the city name.',
            needPlace: 'Where was this? The globe needs a place.',
            needDate: 'When was this? A year is enough.',
            titlePlaceholder: 'Give it a title',
            textPlaceholder: 'Write about that day…',
            promptsTitle: 'Not sure what to write? Pick a start',
            prompts: {
                surprise: 'What surprised you most that day?',
                picture: 'If you could keep only one picture',
                company: 'Who were you with?'
            },
            bold: 'Bold',
            quote: 'Quote',
            heading: 'Heading',
            insertPhoto: 'Photo',
            fromComputer: 'Choose new',
            captionPlaceholder: 'Add a caption',
            sourceNote: 'This text uses formatting the new editor cannot show, so it is shown as Markdown.',
            saveFailed: 'Could not save this memory. The browser may be out of space or blocking storage.'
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
            dataManagement: '数据管理',
            exportBackup: '导出备份',
            importBackup: '导入备份',
            storedInBrowser: '记忆和照片只保存在当前浏览器里。建议定期导出备份，换设备时也用它搬过去。',
            exportDone: '备份已导出。',
            exportFailed: '备份导出失败，请再试一次。',
            importConfirm: '用备份里的 {count} 条记忆替换这里的全部内容吗？',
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
        backup: {
            oneChange: '有 1 处改动还没备份，现在只存在这个浏览器里。',
            changes: '有 {count} 处改动还没备份，现在只存在这个浏览器里。',
            now: '现在备份',
            later: '以后再说',
            last: '上次备份：{date}',
            never: '还没有备份过',
            checked: '已备份 {memories} 条记忆和 {photos} 张照片，检查过可以正常导入。'
        },
        locationForm: {
            title: '写一段新的记忆',
            editTitle: '编辑记忆',
            save: '保存',
            draftSaved: '草稿已存在本机',
            draftFailed: '草稿没能保存',
            draftRestored: '已接着上次没写完的内容。',
            startOver: '重新开始',
            startOverConfirm: '确定丢掉这份草稿吗？',
            dropPhotos: '拖入或选择照片',
            choosePhotos: '添加照片',
            dropHint: '自动读出时间和地点',
            addPhoto: '添加照片',
            removePhoto: '移除照片',
            makeCover: '设为封面',
            photosSkipped: '这些照片无法读取：{names}',
            fromPhotos: '来自照片，点一下可以改',
            when: '什么时候',
            where: '在哪里',
            tags: '标签',
            year: '年',
            month: '月',
            day: '日',
            wholeMonth: '不选日期',
            done: '好了',
            placePlaceholder: '例如：京都, 日本',
            findPlace: '查找',
            finding: '正在查地点…',
            cityNotFound: '地图上找不到这个城市，请换个写法试试。',
            lookupFailed: '没连上地图服务，请再试一次，或手动填写城市名。',
            needPlace: '这是在哪里？有了地点才能标在地球上。',
            needDate: '这是什么时候？只选年份也可以。',
            titlePlaceholder: '给这段经历起个标题',
            textPlaceholder: '写下那天的事……',
            promptsTitle: '不知道写什么？挑一个开头',
            prompts: {
                surprise: '那天最意外的事是什么？',
                picture: '如果只能记住一个画面',
                company: '和谁一起去的？'
            },
            bold: '加粗',
            quote: '引用',
            heading: '小标题',
            insertPhoto: '插入照片',
            fromComputer: '选新照片',
            captionPlaceholder: '写一句说明',
            sourceNote: '这段文字用了新书写区显示不了的格式，所以按 Markdown 原文显示。',
            saveFailed: '这段记忆没能保存，可能是浏览器空间不足或禁止了存储。'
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
