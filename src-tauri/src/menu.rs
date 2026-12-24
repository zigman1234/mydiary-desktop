use tauri::App;

#[cfg(target_os = "macos")]
pub fn install(app: &App) -> tauri::Result<()> {
    use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
    use tauri::Emitter;
    use tauri_plugin_opener::OpenerExt;

    let handle = app.handle();

    let app_menu = SubmenuBuilder::new(handle, "MyDiary")
        .item(&PredefinedMenuItem::about(
            handle,
            Some("MyDiary Desktop 정보"),
            None,
        )?)
        .separator()
        .item(&PredefinedMenuItem::services(handle, None)?)
        .separator()
        .item(&PredefinedMenuItem::hide(handle, None)?)
        .item(&PredefinedMenuItem::hide_others(handle, None)?)
        .item(&PredefinedMenuItem::show_all(handle, None)?)
        .separator()
        .item(&PredefinedMenuItem::quit(handle, None)?)
        .build()?;

    let edit_menu = SubmenuBuilder::new(handle, "편집")
        .item(&PredefinedMenuItem::undo(handle, None)?)
        .item(&PredefinedMenuItem::redo(handle, None)?)
        .separator()
        .item(&PredefinedMenuItem::cut(handle, None)?)
        .item(&PredefinedMenuItem::copy(handle, None)?)
        .item(&PredefinedMenuItem::paste(handle, None)?)
        .item(&PredefinedMenuItem::select_all(handle, None)?)
        .build()?;

    let help_guide = MenuItemBuilder::new("화면별 사용 가이드")
        .id("help-guide")
        .accelerator("F1")
        .build(handle)?;
    let help_faq = MenuItemBuilder::new("자주 묻는 질문 (FAQ)")
        .id("help-faq")
        .build(handle)?;
    let help_support = MenuItemBuilder::new("개발자 문의 및 지원")
        .id("help-support")
        .build(handle)?;
    let help_about = MenuItemBuilder::new("MyDiary Desktop 정보")
        .id("help-about")
        .build(handle)?;

    let help_menu = SubmenuBuilder::new(handle, "도움말")
        .item(&help_guide)
        .item(&help_faq)
        .item(&help_support)
        .separator()
        .item(&help_about)
        .build()?;

    let menu = MenuBuilder::new(handle)
        .items(&[&app_menu, &edit_menu, &help_menu])
        .build()?;

    app.set_menu(menu)?;

    app.on_menu_event(|app_handle, event| match event.id().as_ref() {
        "help-guide" => {
            let _ = app_handle.emit("open-help", "guide");
        }
        "help-faq" => {
            let _ = app_handle.emit("open-help", "faq");
        }
        "help-about" => {
            let _ = app_handle.emit("open-help", "about");
        }
        "help-support" => {
            let _ = app_handle
                .opener()
                .open_url("mailto:sbjwin4271@gmail.com", None::<&str>);
        }
        _ => {}
    });

    Ok(())
}

#[cfg(not(target_os = "macos"))]
pub fn install(_app: &App) -> tauri::Result<()> {
    Ok(())
}
