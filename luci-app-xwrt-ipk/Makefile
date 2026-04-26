include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-xwrt
PKG_VERSION:=1.0.0
PKG_RELEASE:=1

include $(INCLUDE_DIR)/package.mk

define Build/Prepare
endef
define Build/Configure
endef
define Build/Compile
endef

define Package/luci-app-xwrt
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=LuCI interface for xWRT (mihomo proxy manager)
  DEPENDS:=+luci-base
  PKGARCH:=all
endef

define Package/luci-app-xwrt/description
  LuCI web interface for xWRT — a mihomo transparent proxy manager for OpenWRT.
  Provides status dashboard, service control, mode switching and subscription management.
endef

define Package/luci-app-xwrt/install
	$(INSTALL_DIR) $(1)/usr/lib/lua/luci/controller
	$(INSTALL_DATA) ./luasrc/controller/xwrt.lua \
		$(1)/usr/lib/lua/luci/controller/

	$(INSTALL_DIR) $(1)/usr/lib/lua/luci/view/xwrt
	$(INSTALL_DATA) ./luasrc/view/xwrt/*.htm \
		$(1)/usr/lib/lua/luci/view/xwrt/

	$(INSTALL_DIR) $(1)/www/luci-static/resources/xwrt
	$(INSTALL_DATA) ./htdocs/luci-static/resources/xwrt/xwrt.js \
		$(1)/www/luci-static/resources/xwrt/

	$(INSTALL_DIR) $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) ./root/usr/share/luci/menu.d/luci-app-xwrt.json \
		$(1)/usr/share/luci/menu.d/
endef

$(eval $(call BuildPackage,luci-app-xwrt))
