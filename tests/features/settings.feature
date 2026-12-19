@settings
Feature: The settings of the site
  As the site's administrator
  I want the settings, the data, the accounts and the plugins to be what the site was built with
  So that each role works with what it may use

  Scenario: An administrator has every setting
    Given I am a logged in user with the "manager" user
    Then I should see the settings menu
    And the settings menu should offer "Plugin manager"
    And the settings menu should offer "Data sources"
    And the settings menu should offer "Users & Permissions"
    When I open the settings "Users & Permissions"
    Then I should be on the page "Users & Permissions"

  Scenario: A member has no settings
    Given I am a logged in user with the "member" user
    Then I should not see the settings menu
    And I should not be able to use the UI editor
    And I should not be able to open the settings "plugin-manager"
    And I should not be able to open the settings "users-permissions"

  Scenario: The users and their roles
    Given I am a logged in user with the "administrator" user
    When I go to the users
    Then the user "manager" should have the roles "Admin"
    And the user "member" should have the roles "Member"
    And the user "administrator" should have the roles "Root, Member, Admin"
    And the roles should include "Admin"
    And the roles should include "Member"
    And the role "Admin" should list the user "manager"
    And the role "Admin" should not list the user "member"
    And the role "Member" should list the user "member"

  Scenario: The plugins
    Given I am a logged in user with the "administrator" user
    When I search the plugins for "Access control"
    Then the plugin "Access control" should be enabled

  Scenario: The collections and their fields
    Given I am a logged in user with the "manager" user
    When I go to the collections
    Then the collections should include "Orders"
    And the collections should include "Users"
    And the collection "Orders" should have the field "Customer"
    And the collection "Orders" should have the field "Status"
    And the collection "Orders" should not have the field "Price"

  Scenario: A collection is created and deleted
    Given I am a logged in user with the "manager" user
    When I create the collection "Webship test things" named "webship_test_things"
    Then the collections should include "Webship test things"
    And the collection "Webship test things" should have the field "Created at"
    When I delete the collection "Webship test things"
    Then the collections should not include "Webship test things"

  Scenario: A page is added to the menu and deleted
    Given I am a logged in user with the "manager" user
    Then I should be able to use the UI editor
    When I add the page "Webship test page" to the menu
    Then the menu should have the page "Webship test page"
    When I delete the page "Webship test page" from the menu
    Then the menu should not have the page "Webship test page"
    And the menu should have the page "Orders"
    When I turn the UI editor off
