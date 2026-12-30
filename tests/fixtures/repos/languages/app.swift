import Foundation

protocol Store {}

struct Cart {
    func add(item: String) {
        log(item)
    }
}

private func log(_ item: String) {}
