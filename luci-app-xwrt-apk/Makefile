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
  LuCI interface for xWRT — mihomo transparent proxy manager for OpenWRT.
  New LuCI JS implementation for OpenWRT 25.x (APK), no luci-compat required.
endef

define Package/luci-app-xwrt/install
	$(INSTALL_DIR) $(1)/www/luci-static/resources/view/xwrt
	$(INSTALL_DATA) ./htdocs/luci-static/resources/view/xwrt/*.js \
		$(1)/www/luci-static/resources/view/xwrt/

	$(INSTALL_DIR) $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) ./root/usr/share/luci/menu.d/luci-app-xwrt.json \
		$(1)/usr/share/luci/menu.d/

	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) ./root/usr/share/rpcd/acl.d/luci-app-xwrt.json \
		$(1)/usr/share/rpcd/acl.d/

	$(INSTALL_DIR) $(1)/usr/libexec/rpcd
	$(INSTALL_BIN) ./root/usr/libexec/rpcd/xwrt \
		$(1)/usr/libexec/rpcd/
endef

$(eval $(call BuildPackage,luci-app-xwrt))
